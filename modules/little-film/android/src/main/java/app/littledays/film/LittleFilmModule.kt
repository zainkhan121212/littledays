package app.littledays.film

import android.graphics.*
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect.Composition as P
import android.text.*
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.transformer.*
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.io.File
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean

@androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
class LittleFilmModule : Module() {
  private var saving: Pair<File, Promise>? = null
  private val main = Handler(Looper.getMainLooper())
  private val running = AtomicBoolean(false)
  @Volatile private var stopped = false
  @Volatile private var progress = 0
  private var active: Transformer? = null
  private var interrupt: (() -> Unit)? = null

  private fun vibrator(): android.os.Vibrator? {
    val ctx = appContext.reactContext ?: return null
    return if (android.os.Build.VERSION.SDK_INT >= 31)
      (ctx.getSystemService(android.content.Context.VIBRATOR_MANAGER_SERVICE) as android.os.VibratorManager).defaultVibrator
    else @Suppress("DEPRECATION") (ctx.getSystemService(android.content.Context.VIBRATOR_SERVICE) as android.os.Vibrator)
  }

  private fun playHaptic(pattern: String): Boolean {
    if (android.os.Build.VERSION.SDK_INT < 31) return false
    val v = vibrator() ?: return false
    if (!v.hasVibrator()) return false
    // (primitive, strength 0..1, pause before it in ms)
    val steps: List<Triple<Int, Float, Int>> = when (pattern) {
      "tap" -> listOf(Triple(P.PRIMITIVE_TICK, 0.7f, 0))
      "tick" -> listOf(Triple(P.PRIMITIVE_LOW_TICK, 0.65f, 0))
      "pop" -> listOf(Triple(P.PRIMITIVE_CLICK, 0.55f, 0))
      "confirm" -> listOf(Triple(P.PRIMITIVE_CLICK, 0.45f, 0), Triple(P.PRIMITIVE_CLICK, 0.9f, 70))
      "bloom" -> listOf(Triple(P.PRIMITIVE_QUICK_RISE, 0.45f, 0), Triple(P.PRIMITIVE_CLICK, 1f, 30), Triple(P.PRIMITIVE_TICK, 0.5f, 110))
      "reject" -> listOf(Triple(P.PRIMITIVE_LOW_TICK, 1f, 0), Triple(P.PRIMITIVE_LOW_TICK, 0.6f, 90))
      "toggleOn" -> listOf(Triple(P.PRIMITIVE_QUICK_RISE, 0.3f, 0), Triple(P.PRIMITIVE_CLICK, 0.6f, 10))
      "toggleOff" -> listOf(Triple(P.PRIMITIVE_TICK, 0.6f, 0))
      "longPress" -> listOf(Triple(P.PRIMITIVE_THUD, 0.6f, 0))
      "book" -> listOf(Triple(P.PRIMITIVE_SLOW_RISE, 0.5f, 0), Triple(P.PRIMITIVE_THUD, 0.55f, 40), Triple(P.PRIMITIVE_TICK, 0.4f, 140))
      "page" -> listOf(Triple(P.PRIMITIVE_TICK, 0.4f, 0), Triple(P.PRIMITIVE_TICK, 0.25f, 60))
      "dragStart" -> listOf(Triple(P.PRIMITIVE_CLICK, 0.4f, 0))
      "dragEnd" -> listOf(Triple(P.PRIMITIVE_TICK, 0.5f, 0))
      else -> return false
    }
    if (!v.areAllPrimitivesSupported(*steps.map { it.first }.toIntArray())) return false
    val c = android.os.VibrationEffect.startComposition()
    for ((p, s, d) in steps) c.addPrimitive(p, maxOf(s, 0.6f).coerceAtMost(1f), d)
    return try { v.vibrate(c.compose()); true } catch (e: Exception) { false }
  }

  override fun definition() = ModuleDefinition {
    Name("LittleFilm")
    AsyncFunction("bookAsset") { name: String -> BookFiles.bundled(appContext.reactContext!!, name) }
    AsyncFunction("bookPage") { uri: String, index: Int -> BookFiles.page(appContext.reactContext!!, uri, index) }
    AsyncFunction("saveBook") { uri: String, promise: Promise ->
      val source = BookFiles.local(appContext.reactContext!!, uri)
      main.post {
        if (saving != null) { promise.reject("BUSY", "Already saving", null); return@post }
        saving = source to promise
        try {
          val intent = android.content.Intent(android.content.Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(android.content.Intent.CATEGORY_OPENABLE)
            type = "application/pdf"
            putExtra(android.content.Intent.EXTRA_TITLE, source.name)
          }
          appContext.throwingActivity.startActivityForResult(intent, 46251)
        } catch (e: Exception) {
          saving = null
          promise.reject("SAVE", "Cannot open the save dialog", null)
        }
      }
    }
    OnActivityResult { _, (request, result, data) ->
      if (request == 46251) {
        val pending = saving
        saving = null
        if (pending != null) {
          val (source, promise) = pending
          val target = data?.data
          if (result != android.app.Activity.RESULT_OK || target == null) promise.resolve(false)
          else Thread {
            try {
              val resolver = appContext.reactContext!!.contentResolver
              requireNotNull(resolver.openOutputStream(target, "wt")).use { out ->
                source.inputStream().use { it.copyTo(out) }
              }
              promise.resolve(true)
            } catch (e: Exception) { promise.reject("SAVE", "Could not save a copy", null) }
          }.start()
        }
      }
    }
    Function("testStoreAllowed") {
      val flags = appContext.reactContext?.applicationInfo?.flags ?: 0
      (flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
    }
    AsyncFunction("verifyGoogle") Coroutine { token: String, client: String, subject: String ->
      GoogleAccount.verify(token, client, subject)
    }
    // Rich touch feedback: layered vibration "primitives" (click, tick, rise, thud).
    // Returns false when the phone cannot play them, so JavaScript falls back.
    Function("haptic") { pattern: String -> playHaptic(pattern) }
    Function("audioState") {
      val manager = appContext.reactContext!!.getSystemService(android.content.Context.AUDIO_SERVICE) as android.media.AudioManager
      mapOf("quiet" to (manager.ringerMode == android.media.AudioManager.RINGER_MODE_SILENT),
            "music" to manager.isMusicActive)
    }
    Function("progress") { progress }
    Function("cancel") {
      stopped = true
      main.post { interrupt?.invoke() }
      true
    }
    AsyncFunction("render") { json: String, promise: Promise ->
      if (!running.compareAndSet(false,true)) {
        promise.reject("BUSY","Already rendering",null)
        return@AsyncFunction
      }
      progress = 0
      stopped = false
      val context = appContext.reactContext!!
      val dir = File(context.cacheDir,"frames-" + UUID.randomUUID())
      val output = File(context.filesDir,"LittleDays-" + UUID.randomUUID() + ".mp4")
      fun finish(error: Throwable?) {
        interrupt = null
        active = null
        dir.deleteRecursively()
        running.set(false)
        if (error == null) {
          progress = 100
          promise.resolve(Uri.fromFile(output).toString())
        } else {
          output.delete()
          promise.reject("RENDER","Could not export the film",error)
        }
      }
      try {
        check(dir.mkdir())
        val config = JSONObject(json)
        val slides = config.getJSONArray("slides")
        val length = config.getLong("seconds") * 1000
        val video = EditedMediaItemSequence.Builder(setOf(C.TRACK_TYPE_VIDEO))
        val audio = EditedMediaItemSequence.Builder(setOf(C.TRACK_TYPE_AUDIO))
        var hasAudio = false
        for (i in 0 until slides.length()) {
          check(!stopped)
          val slide = slides.getJSONObject(i)
          val image = File(dir,"frame-$i.jpg")
          frame(image,slide,config.getString("tint"))
          val item = MediaItem.Builder().setUri(Uri.fromFile(image)).setImageDurationMs(length).build()
          video.addItem(EditedMediaItem.Builder(item).setFrameRate(24).build())
          var gap = length
          if (slide.has("audio")) {
            val uri = Uri.parse(slide.getString("audio"))
            val meta = MediaMetadataRetriever()
            val duration = try {
              meta.setDataSource(context,uri)
              meta.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLong() ?: 0L
            } finally { meta.release() }
            val start = (slide.optDouble("start",0.0)*1000).toLong().coerceAtLeast(0L)
            val end = minOf(duration,start+length,(slide.optDouble("end",duration/1000.0)*1000).toLong())
            if (end > start) {
              val clip = MediaItem.ClippingConfiguration.Builder().setStartPositionMs(start).setEndPositionMs(end).build()
              val sound = MediaItem.Builder().setUri(uri).setClippingConfiguration(clip).build()
              audio.addItem(EditedMediaItem.Builder(sound).setRemoveVideo(true).build())
              hasAudio = true
              gap -= end-start
            }
          }
          if (gap>0) audio.addGap(gap*1000)
          progress = 20*(i+1)/slides.length()
        }
        val tracks = mutableListOf(video.build())
        if (hasAudio) tracks.add(audio.build())
        val composition = Composition.Builder(tracks).build()
        main.post {
          try {
            check(!stopped)
            val renderer = Transformer.Builder(context)
              .setVideoMimeType(MimeTypes.VIDEO_H264)
              .setAudioMimeType(MimeTypes.AUDIO_AAC)
              .addListener(object: Transformer.Listener {
                override fun onCompleted(composition: Composition, result: ExportResult) { finish(null) }
                override fun onError(composition: Composition, result: ExportResult, exception: ExportException) { finish(exception) }
              }).build()
            active = renderer
            interrupt = { renderer.cancel(); finish(InterruptedException()) }
            renderer.start(composition,output.absolutePath)
            val holder = ProgressHolder()
            main.post(object: Runnable {
              override fun run() {
                if (active !== renderer) return
                if (renderer.getProgress(holder)==Transformer.PROGRESS_STATE_AVAILABLE) progress=20+holder.progress*4/5
                main.postDelayed(this,400)
              }
            })
          } catch (e:Exception) { finish(e) }
        }
      } catch(e:Exception) { finish(e) }
    }
    OnDestroy { stopped=true; main.post { interrupt?.invoke() } }
  }

  private fun frame(file:File, slide:JSONObject, tint:String) {
    val bitmap=Bitmap.createBitmap(720,1280,Bitmap.Config.ARGB_8888)
    val canvas=Canvas(bitmap)
    canvas.drawColor(Color.parseColor(if(tint=="Night") "#12211f" else "#684735"))
    if (slide.has("photo")) {
      val source=BitmapFactory.decodeFile(Uri.parse(slide.getString("photo")).path) ?: error("Missing photo")
      val scale=minOf(720f/source.width,850f/source.height)
      val w=source.width*scale/2
      val h=source.height*scale/2
      canvas.drawBitmap(source,null,RectF(360-w,480-h,360+w,480+h),Paint(Paint.FILTER_BITMAP_FLAG))
      source.recycle()
    }
    val paint=TextPaint(Paint.ANTI_ALIAS_FLAG)
    paint.color=Color.rgb(255,237,198)
    paint.textSize=26f
    val y=if (slide.has("photo")) 959f else 378f
    canvas.drawText(slide.getString("date"),46f,y,paint)
    paint.typeface=Typeface.SERIF
    paint.textSize=36f
    paint.color=Color.WHITE
    val text=slide.getString("text")
    val lines=StaticLayout.Builder.obtain(text,0,text.length,paint,628)
      .setMaxLines(if (slide.has("photo")) 5 else 15)
      .setEllipsize(TextUtils.TruncateAt.END).build()
    canvas.translate(46f,y+26)
    lines.draw(canvas)
    file.outputStream().use { check(bitmap.compress(Bitmap.CompressFormat.JPEG,94,it)) }
    bitmap.recycle()
  }
}
