package app.littledays.film

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import java.io.File

internal object BookFiles {
  // Metro can return a bare drawable name in the embedded Android bundle.
  @Synchronized fun bundled(context: Context, name: String): String {
    // Bundled garden art, sample photos and the book fonts (OFL, for PDF embedding).
    val font = Regex("node_modules_expogooglefonts_(fraunces|nunitosans|kalam)_[a-z0-9_]+").matches(name)
    // Painted scenes are webp; the web book embeds them.
    val scene = Regex("assets_scenes_[a-z0-9_]+").matches(name)
    require(font || scene || Regex("assets_(meadow|[0-9])").matches(name))
    val resources = context.resources
    val id = resources.getIdentifier(name, "drawable", context.packageName)
      .takeIf { it != 0 } ?: resources.getIdentifier(name, "raw", context.packageName)
    require(id != 0)
    val target = File(context.cacheDir, "book-${context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime}-$name." + if (font) "ttf" else if (scene) "webp" else if (name == "assets_9") "wav" else "jpg")
    if (target.length() == 0L) {
      val tmp = File.createTempFile("book", ".part", context.cacheDir)
      try {
        resources.openRawResource(id).use { input -> tmp.outputStream().use { input.copyTo(it) } }
        check(tmp.length() > 0L && tmp.renameTo(target))
      } finally { tmp.delete() }
    }
    return Uri.fromFile(target).toString()
  }

  fun local(context: Context, raw: String): File {
    val uri = Uri.parse(raw)
    require(uri.scheme == "file")
    val file = File(requireNotNull(uri.path)).canonicalFile
    require(file.parentFile in listOf(context.cacheDir.canonicalFile, context.filesDir.canonicalFile))
    require(file.name.startsWith("LittleDays-") && file.extension == "pdf" && file.length() > 5)
    return file
  }

  fun page(context: Context, raw: String, index: Int): Map<String, Any> {
    val file = local(context, raw)
    file.inputStream().use { val bytes = ByteArray(5); check(it.read(bytes) == 5 && String(bytes) == "%PDF-") }
    ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
      PdfRenderer(descriptor).use { pdf ->
        check(pdf.pageCount > 0)
        if (index == -1) return mapOf("count" to pdf.pageCount)
        pdf.openPage(index).use { page ->
          val bitmap = Bitmap.createBitmap(1440, (1440.0 * page.height / page.width).toInt().coerceIn(1, 2400), Bitmap.Config.ARGB_8888)
          val output = File.createTempFile("book-page-", ".jpg", context.cacheDir)
          try {
            bitmap.eraseColor(Color.WHITE)
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            output.outputStream().use { check(bitmap.compress(Bitmap.CompressFormat.JPEG, 94, it)) }
            return mapOf("count" to pdf.pageCount, "uri" to Uri.fromFile(output).toString(), "width" to page.width, "height" to page.height)
          } catch (e: Exception) {
            output.delete()
            throw e
          } finally { bitmap.recycle() }
        }
      }
    }
  }
}
