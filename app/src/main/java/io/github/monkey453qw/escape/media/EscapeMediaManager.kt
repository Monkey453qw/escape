package io.github.monkey453qw.escape.media

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import android.provider.MediaStore
import androidx.exifinterface.media.ExifInterface
import io.github.monkey453qw.escape.bridge.BridgeException
import io.github.monkey453qw.escape.bridge.BridgeValidation
import io.github.monkey453qw.escape.storage.EscapeDatabase
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.util.UUID

/**
 * Private image storage. Picked or captured images are decoded, limited to
 * 10 MB, resized to a 1600 px long side with the aspect ratio kept, and saved
 * in filesDir/media. The page reads them only through Escape's local media
 * URL handler. Nothing is uploaded.
 */
class EscapeMediaManager(private val context: Context) {

    private val appContext = context.applicationContext
    private val database = EscapeDatabase.getInstance(appContext)
    val mediaDir: File = File(appContext.filesDir, "media").apply { mkdirs() }

    fun storeFromUri(uri: Uri): JSONObject {
        val bytes = readLimited(appContext.contentResolver.openInputStream(uri))
        val mime = appContext.contentResolver.getType(uri)
        return storeBytes(bytes, mime)
    }

    fun storeFromFile(file: File): JSONObject {
        if (file.length() > BridgeValidation.MAX_MEDIA_BYTES) {
            throw BridgeException("media_too_large", "Image must be 10 MB or smaller.")
        }
        val mime = when (file.extension.lowercase()) {
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            else -> null
        }
        return storeBytes(file.readBytes(), mime)
    }

    private fun readLimited(input: InputStream?): ByteArray {
        if (input == null) throw BridgeException("media_unreadable", "Could not open the selected image.")
        input.use { stream ->
            val out = ByteArrayOutputStream()
            val buffer = ByteArray(16 * 1024)
            var total = 0L
            while (true) {
                val n = stream.read(buffer)
                if (n < 0) break
                total += n
                if (total > BridgeValidation.MAX_MEDIA_BYTES) {
                    throw BridgeException("media_too_large", "Image must be 10 MB or smaller.")
                }
                out.write(buffer, 0, n)
            }
            return out.toByteArray()
        }
    }

    private fun isPngBytes(bytes: ByteArray): Boolean {
        return bytes.size >= 8 &&
            bytes[0] == 0x89.toByte() && bytes[1] == 0x50.toByte() &&
            bytes[2] == 0x4E.toByte() && bytes[3] == 0x47.toByte() &&
            bytes[4] == 0x0D.toByte() && bytes[5] == 0x0A.toByte() &&
            bytes[6] == 0x1A.toByte() && bytes[7] == 0x0A.toByte()
    }

    private fun storeBytes(bytes: ByteArray, sourceMime: String? = null): JSONObject {
        if (bytes.isEmpty()) throw BridgeException("media_unreadable", "The selected image is empty.")
        if (bytes.size > BridgeValidation.MAX_MEDIA_BYTES) {
            throw BridgeException("media_too_large", "Image must be 10 MB or smaller.")
        }

        val bounds = BitmapFactory.Options().apply {
            inJustDecodeBounds = true
        }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)

        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
            throw BridgeException("media_invalid", "The selected file is not a supported image.")
        }

        val options = BitmapFactory.Options().apply {
            inSampleSize = sampleSize(bounds.outWidth, bounds.outHeight, MAX_LONG_SIDE)
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }

        val decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
            ?: throw BridgeException("media_invalid", "The selected image could not be decoded.")

        var oriented: Bitmap = decoded
        var finalBitmap: Bitmap? = null

        try {
            val orientation = runCatching {
                ExifInterface(ByteArrayInputStream(bytes)).getAttributeInt(
                    ExifInterface.TAG_ORIENTATION,
                    ExifInterface.ORIENTATION_NORMAL
                )
            }.getOrDefault(ExifInterface.ORIENTATION_NORMAL)

            val matrix = Matrix()

            when (orientation) {
                ExifInterface.ORIENTATION_ROTATE_90 -> matrix.setRotate(90f)
                ExifInterface.ORIENTATION_ROTATE_180 -> matrix.setRotate(180f)
                ExifInterface.ORIENTATION_ROTATE_270 -> matrix.setRotate(270f)
                ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.setScale(-1f, 1f)
                ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.setScale(1f, -1f)
                ExifInterface.ORIENTATION_TRANSPOSE -> {
                    matrix.setRotate(90f)
                    matrix.postScale(-1f, 1f)
                }
                ExifInterface.ORIENTATION_TRANSVERSE -> {
                    matrix.setRotate(270f)
                    matrix.postScale(-1f, 1f)
                }
            }

            if (!matrix.isIdentity) {
                oriented = Bitmap.createBitmap(
                    decoded,
                    0,
                    0,
                    decoded.width,
                    decoded.height,
                    matrix,
                    true
                )
            }

            val scale = minOf(
                1.0,
                MAX_LONG_SIDE.toDouble() / maxOf(oriented.width, oriented.height)
            )
            val targetW = (oriented.width * scale).toInt().coerceAtLeast(1)
            val targetH = (oriented.height * scale).toInt().coerceAtLeast(1)

            finalBitmap = if (targetW == oriented.width && targetH == oriented.height) {
                oriented
            } else {
                Bitmap.createScaledBitmap(oriented, targetW, targetH, true)
            }

            val bitmap = finalBitmap
            val isPng = isPngBytes(bytes) || sourceMime.equals("image/png", ignoreCase = true)

            val extension = if (isPng) "png" else "jpg"
            val outputMime = if (isPng) "image/png" else "image/jpeg"
            val format = if (isPng) {
                Bitmap.CompressFormat.PNG
            } else {
                Bitmap.CompressFormat.JPEG
            }
            val quality = if (isPng) 100 else 90

            val id = "m" + UUID.randomUUID().toString().replace("-", "").take(24)
            val fileName = "$id.$extension"
            val file = File(mediaDir, fileName)

            val out = ByteArrayOutputStream()
            if (!bitmap.compress(format, quality, out)) {
                throw BridgeException("media_invalid", "The selected image could not be decoded.")
            }
            file.writeBytes(out.toByteArray())

            val w = bitmap.width
            val h = bitmap.height
            val size = file.length()

            database.upsertMedia(id, fileName, outputMime, w, h, size)

            return JSONObject()
                .put("id", id)
                .put("ref", "media:$id")
                .put("width", w)
                .put("height", h)
                .put("size", size)
                .put("mime", outputMime)
        } finally {
            finalBitmap?.let {
                if (it !== decoded && it !== oriented) {
                    it.recycle()
                }
            }

            if (oriented !== decoded) {
                oriented.recycle()
            }

            if (!decoded.isRecycled) {
                decoded.recycle()
            }
        }
    }

    private fun sampleSize(width: Int, height: Int, targetLong: Int): Int {
        var sample = 1
        var longSide = maxOf(width, height)
        while (longSide / 2 >= targetLong) {
            longSide /= 2
            sample *= 2
        }
        return sample
    }

    /** Returns the private file for a media id, or null when it is unknown. */
    fun fileFor(id: String): File? {
        if (!BridgeValidation.isValidId(id)) return null
        val record = database.getMedia(id) ?: return null
        if (record.fileName.contains("/") || record.fileName.contains("..")) return null
        val file = File(mediaDir, record.fileName)
        return if (file.isFile) file else null
    }

    fun mimeFor(id: String): String = database.getMedia(id)?.mime ?: "image/jpeg"

    fun totalBytes(): Long {
        var total = 0L
        mediaDir.listFiles()?.forEach { if (it.isFile) total += it.length() }
        return total
    }

    fun clearAllFiles() {
        mediaDir.listFiles()?.forEach { runCatching { it.delete() } }
    }

    /** Copies an exported image into the public Pictures/Escape collection. */
    fun saveExportToGallery(file: File, displayName: String, mime: String): Uri {
        val resolver = appContext.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, displayName)
            put(MediaStore.Images.Media.MIME_TYPE, mime)
            put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Escape")
            put(MediaStore.Images.Media.IS_PENDING, 1)
        }
        val collection = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val uri = resolver.insert(collection, values)
            ?: throw BridgeException("save_failed", "Android could not create the image file.")
        try {
            resolver.openOutputStream(uri)?.use { out ->
                file.inputStream().use { it.copyTo(out) }
            } ?: throw BridgeException("save_failed", "Android could not open the image file.")
            val done = ContentValues().apply {
                put(MediaStore.Images.Media.IS_PENDING, 0)
            }
            resolver.update(uri, done, null, null)
            return uri
        } catch (t: Throwable) {
            runCatching { resolver.delete(uri, null, null) }
            throw t
        }
    }

    companion object {
        const val MAX_LONG_SIDE = 1600
    }
}
