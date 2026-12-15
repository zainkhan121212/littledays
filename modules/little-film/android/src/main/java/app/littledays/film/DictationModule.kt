package app.littledays.film

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognitionSupport
import android.speech.RecognitionSupportCallback
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.annotation.RequiresApi
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale
import java.util.concurrent.Executor

/**
 * Dictation into the composer text box with Android's own SpeechRecognizer.
 * No audio is written anywhere: the recognizer returns text only.
 * Every SpeechRecognizer call runs on the main thread, as Android requires.
 */
class DictationModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var recognizer: SpeechRecognizer? = null
  private var session = 0
  private var finished = true

  private fun emit(id: Int, type: String, text: String? = null, code: Int? = null) {
    val body = mutableMapOf<String, Any?>("session" to id, "type" to type)
    if (text != null) body["text"] = text
    if (code != null) body["code"] = code
    sendEvent("onDictation", body)
  }

  private fun release() {
    val r = recognizer ?: return
    recognizer = null
    try { r.cancel() } catch (_: Exception) {}
    try { r.destroy() } catch (_: Exception) {}
  }

  private fun best(b: Bundle?): String =
    b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim() ?: ""

  private fun intent(ctx: Context, tag: String) = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
    putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
    putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag)
    putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
    putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
    putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
    putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, ctx.packageName)
  }

  private fun listener(id: Int) = object : RecognitionListener {
    override fun onReadyForSpeech(params: Bundle?) { if (id == session && !finished) emit(id, "ready") }
    override fun onBeginningOfSpeech() { if (id == session && !finished) emit(id, "speech") }
    override fun onRmsChanged(rmsdB: Float) {}
    override fun onBufferReceived(buffer: ByteArray?) {}
    override fun onEndOfSpeech() { if (id == session && !finished) emit(id, "quiet") }
    override fun onPartialResults(partialResults: Bundle?) {
      if (id != session || finished) return
      val text = best(partialResults)
      if (text.isNotEmpty()) emit(id, "partial", text)
    }
    override fun onResults(results: Bundle?) {
      if (id != session || finished) return
      finished = true
      emit(id, "final", best(results))
      emit(id, "end")
      main.post { if (id == session) release() }
    }
    override fun onError(error: Int) {
      if (id != session || finished) return
      finished = true
      emit(id, "error", code = error)
      emit(id, "end")
      main.post { if (id == session) release() }
    }
    override fun onEvent(eventType: Int, params: Bundle?) {}
  }

  @RequiresApi(33)
  private fun probe(ctx: Context, tag: String, promise: Promise) {
    val out = mutableMapOf<String, Any?>("known" to false)
    val probes = mutableListOf<SpeechRecognizer>()
    var waiting = 0
    var done = false
    fun finish() {
      if (done) return
      done = true
      for (r in probes) try { r.destroy() } catch (_: Exception) {}
      promise.resolve(out)
    }
    val exec = Executor { main.post(it) }
    fun ask(r: SpeechRecognizer, key: String) {
      probes.add(r)
      waiting++
      r.checkRecognitionSupport(intent(ctx, tag), exec, object : RecognitionSupportCallback {
        override fun onSupportResult(s: RecognitionSupport) {
          out["known"] = true
          out[key + "Installed"] = s.installedOnDeviceLanguages
          out[key + "Supported"] = s.supportedOnDeviceLanguages
          out[key + "Online"] = s.onlineLanguages
          waiting--
          if (waiting <= 0) finish()
        }
        override fun onError(error: Int) {
          waiting--
          if (waiting <= 0) finish()
        }
      })
    }
    try {
      if (SpeechRecognizer.isOnDeviceRecognitionAvailable(ctx))
        ask(SpeechRecognizer.createOnDeviceSpeechRecognizer(ctx), "device")
    } catch (_: Exception) {}
    try {
      if (SpeechRecognizer.isRecognitionAvailable(ctx))
        ask(SpeechRecognizer.createSpeechRecognizer(ctx), "default")
    } catch (_: Exception) {}
    if (waiting <= 0) finish() else main.postDelayed({ finish() }, 2500)
  }

  override fun definition() = ModuleDefinition {
    Name("LittleDictation")
    Events("onDictation")

    AsyncFunction("status") { promise: Promise ->
      main.post {
        val ctx = appContext.reactContext
        val available = ctx != null && SpeechRecognizer.isRecognitionAvailable(ctx)
        val onDevice = ctx != null && Build.VERSION.SDK_INT >= 31 &&
          SpeechRecognizer.isOnDeviceRecognitionAvailable(ctx)
        promise.resolve(mapOf(
          "available" to available,
          "onDevice" to onDevice,
          "device" to Locale.getDefault().toLanguageTag(),
          "sdk" to Build.VERSION.SDK_INT,
        ))
      }
    }

    // Which languages the recognizers can handle on device or online (Android 13+ only).
    AsyncFunction("support") { tag: String, promise: Promise ->
      main.post {
        val ctx = appContext.reactContext
        if (ctx == null || Build.VERSION.SDK_INT < 33) {
          promise.resolve(mapOf("known" to false))
          return@post
        }
        try { probe(ctx, tag, promise) } catch (e: Exception) { promise.resolve(mapOf("known" to false)) }
      }
    }

    // onDevice = true never falls back to an online recognizer by itself.
    AsyncFunction("start") { tag: String, onDevice: Boolean, id: Int, promise: Promise ->
      main.post {
        val ctx = appContext.reactContext
        if (ctx == null) {
          promise.reject("NO_CONTEXT", "Dictation is not ready", null)
          return@post
        }
        release()
        session = id
        finished = false
        try {
          val device = onDevice && Build.VERSION.SDK_INT >= 31 &&
            SpeechRecognizer.isOnDeviceRecognitionAvailable(ctx)
          if (onDevice && !device) {
            finished = true
            promise.reject("NO_ON_DEVICE", "On-device recognition is unavailable", null)
            return@post
          }
          if (!device && !SpeechRecognizer.isRecognitionAvailable(ctx)) {
            finished = true
            promise.reject("UNAVAILABLE", "No speech recogniser on this phone", null)
            return@post
          }
          val r = if (device && Build.VERSION.SDK_INT >= 31)
            SpeechRecognizer.createOnDeviceSpeechRecognizer(ctx)
          else SpeechRecognizer.createSpeechRecognizer(ctx)
          recognizer = r
          r.setRecognitionListener(listener(id))
          r.startListening(intent(ctx, tag))
          promise.resolve(mapOf("session" to id, "onDevice" to device))
        } catch (e: Exception) {
          finished = true
          release()
          promise.reject("START_FAILED", e.message ?: "Could not start dictation", e)
        }
      }
    }

    // Stop listening and deliver what was heard as a final result.
    AsyncFunction("stop") { id: Int, promise: Promise ->
      main.post {
        if (id == session && !finished) try { recognizer?.stopListening() } catch (_: Exception) {}
        promise.resolve(null)
      }
    }

    // Throw away everything heard in this session. No events follow.
    AsyncFunction("cancel") { id: Int, promise: Promise ->
      main.post {
        if (id == session) {
          finished = true
          release()
        }
        promise.resolve(null)
      }
    }

    // Leaving the app ends listening; JS also stops on AppState changes.
    OnActivityEntersBackground {
      main.post {
        if (!finished) try { recognizer?.stopListening() } catch (_: Exception) {}
      }
    }

    OnDestroy {
      main.post {
        finished = true
        session = -1
        release()
      }
    }
  }
}
