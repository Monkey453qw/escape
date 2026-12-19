package io.github.monkey453qw.escape.export

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Build
import android.webkit.WebView
import io.github.monkey453qw.escape.bridge.BridgeException
import io.github.monkey453qw.escape.bridge.BridgeValidation
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

/**
 * Captures the real WebView content viewport at device pixel size.
 *
 * The WebView is laid out inside the Android system-bar insets by MainActivity,
 * so this bitmap contains the app content only: no Android status bar, no
 * navigation bar and no scrollbars. The locked rule is that the chat's own
 * status bar is off unless the user turns the setting on.
 */
class EscapeExportManager(private val context: Context) {

    private val appContext = context.applicationContext
    private val exportDir = File(appContext.cacheDir, "exports").apply { mkdirs() }
    private val records = LinkedHashMap<String, ExportRecord>()

    data class ExportRecord(
        val id: String,
        val file: File,
        val fileName: String,
        val mime: String,
        val width: Int,
        val height: Int,
        val size: Long,
        val format: String
    )

    fun capture(webView: WebView, spec: BridgeValidation.ExportSpec): ExportRecord {
        val width = webView.width
        val height = webView.height
        val dims = BridgeValidation.exportDimensions(width, height, spec.statusBar, spec.scalePercent)
        if (spec.format == "webp" && Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            throw BridgeException("unsupported_format", "WebP export needs Android 11 or newer.")
        }
        val bitmap = Bitmap.createBitmap(dims.width, dims.height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val scale = spec.scalePercent.coerceIn(50, 100) / 100f
        if (scale != 1f) canvas.scale(scale, scale)
        // webView.draw must run on the UI thread. The bridge calls this from
        // the JavaBridge thread through MainActivity.runOnUiThread.
        webView.draw(canvas)
        val ext = if (spec.format == "jpeg") "jpg" else spec.format
        val exportId = "e" + System.currentTimeMillis().toString(36) + UUID.randomUUID().toString().replace("-", "").take(6)
        val file = File(exportDir, "$exportId.$ext")
        val format = when (spec.format) {
            "jpeg" -> Bitmap.CompressFormat.JPEG
            "webp" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) Bitmap.CompressFormat.WEBP_LOSSY else {
                @Suppress("DEPRECATION")
                Bitmap.CompressFormat.WEBP
            }
            else -> Bitmap.CompressFormat.PNG
        }
        val mime = when (spec.format) {
            "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            else -> "image/png"
        }
        try {
            FileOutputStream(file).use { out ->
                if (!bitmap.compress(format, spec.quality, out)) {
                    throw BridgeException("export_failed", "The image could not be encoded.")
                }
            }
        } finally {
            bitmap.recycle()
        }
        val record = ExportRecord(
            id = exportId,
            file = file,
            fileName = spec.fileName,
            mime = mime,
            width = dims.width,
            height = dims.height,
            size = file.length(),
            format = spec.format
        )
        records[exportId] = record
        if (records.size > 8) records.remove(records.keys.first())
        return record
    }

    fun record(id: String): ExportRecord? = records[id]

    fun toJson(record: ExportRecord): JSONObject = JSONObject()
        .put("exportId", record.id)
        .put("fileName", record.fileName)
        .put("mime", record.mime)
        .put("width", record.width)
        .put("height", record.height)
        .put("size", record.size)
        .put("format", record.format)

    fun clearTemp(): Long {
        var freed = 0L
        exportDir.listFiles()?.forEach {
            if (it.isFile) {
                val len = it.length()
                if (it.delete()) freed += len
            }
        }
        records.clear()
        return freed
    }
}
