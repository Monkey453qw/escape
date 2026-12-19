package io.github.monkey453qw.escape.backup

import android.content.Context
import android.net.Uri
import io.github.monkey453qw.escape.bridge.BridgeException
import io.github.monkey453qw.escape.bridge.BridgeValidation
import io.github.monkey453qw.escape.media.EscapeMediaManager
import io.github.monkey453qw.escape.storage.EscapeDatabase
import io.github.monkey453qw.escape.storage.EscapePreferences
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

/**
 * Local backup archive: one ZIP with backup.json, all chats, presets, settings
 * and the private media files. Export and import use Android's document picker
 * (SAF). Import validates every entry before it touches current data, blocks
 * zip-slip names, and enforces size limits.
 */
class EscapeBackupManager(private val context: Context) {

    private val appContext = context.applicationContext
    private val database = EscapeDatabase.getInstance(appContext)
    private val preferences = EscapePreferences(appContext)
    private val media = EscapeMediaManager(appContext)

    fun exportTo(uri: Uri): JSONObject {
        val projects = JSONArray()
        for (p in database.listProjects()) projects.put(p)
        val presets = database.listPresets()
        val settings = runCatching { JSONObject(preferences.settingsJson()) }.getOrElse { JSONObject() }
        val mediaRecords = JSONArray()
        for (m in database.listMedia()) {
            mediaRecords.put(
                JSONObject()
                    .put("id", m.id)
                    .put("fileName", m.fileName)
                    .put("mime", m.mime)
                    .put("width", m.width)
                    .put("height", m.height)
                    .put("size", m.size)
            )
        }
        val backup = JSONObject()
            .put("format", FORMAT)
            .put("version", VERSION)
            .put("exportedAt", System.currentTimeMillis())
            .put("projects", projects)
            .put("presets", presets)
            .put("settings", settings)
            .put("media", mediaRecords)

        var bytes = 0L
        appContext.contentResolver.openOutputStream(uri)?.use { raw ->
            ZipOutputStream(raw).use { zip ->
                val jsonBytes = backup.toString().toByteArray(Charsets.UTF_8)
                zip.putNextEntry(ZipEntry("backup.json"))
                zip.write(jsonBytes)
                zip.closeEntry()
                bytes += jsonBytes.size
                for (m in database.listMedia()) {
                    val file = File(media.mediaDir, m.fileName)
                    if (!file.isFile) continue
                    zip.putNextEntry(ZipEntry("media/${m.fileName}"))
                    file.inputStream().use { it.copyTo(zip) }
                    zip.closeEntry()
                    bytes += file.length()
                }
            }
        } ?: throw BridgeException("backup_failed", "Android could not open the backup file for writing.")

        return JSONObject()
            .put("projects", projects.length())
            .put("media", mediaRecords.length())
            .put("bytes", bytes)
    }

    fun importFrom(uri: Uri): JSONObject {
        val tempDir = File(appContext.cacheDir, "backup-import-${System.currentTimeMillis()}")
        if (!tempDir.mkdirs()) throw BridgeException("invalid_backup", "Could not prepare the import.")
        try {
            extractZip(uri, tempDir)
            val backupFile = File(tempDir, "backup.json")
            if (!backupFile.isFile) throw BridgeException("invalid_backup", "This ZIP is not an Escape backup.")
            val backup = try {
                JSONObject(backupFile.readText(Charsets.UTF_8))
            } catch (e: Exception) {
                throw BridgeException("invalid_backup", "The backup description is not valid JSON.")
            }
            if (backup.optString("format") != FORMAT || backup.optInt("version", -1) != VERSION) {
                throw BridgeException("invalid_backup", "This backup version is not supported.")
            }

            // Validate everything before changing any current data.
            val projectArr = backup.optJSONArray("projects") ?: JSONArray()
            if (projectArr.length() > 200) throw BridgeException("invalid_backup", "The backup has too many chats.")
            val projects = ArrayList<JSONObject>()
            for (i in 0 until projectArr.length()) {
                val p = projectArr.optJSONObject(i) ?: throw BridgeException("invalid_backup", "A chat in the backup is invalid.")
                projects.add(BridgeValidation.parseProject(p))
            }
            val presets = BridgeValidation.parsePresets(backup.optJSONArray("presets")?.toString() ?: "[]")
            val settings = BridgeValidation.parseSettings(backup.optJSONObject("settings")?.toString() ?: "{}")
            val mediaArr = backup.optJSONArray("media") ?: JSONArray()
            if (mediaArr.length() > 1000) throw BridgeException("invalid_backup", "The backup has too many media records.")
            data class Meta(val id: String, val fileName: String, val mime: String, val w: Int, val h: Int, val size: Long)
            val metas = ArrayList<Meta>()
            val now = System.currentTimeMillis()
            val mediaRecords = ArrayList<EscapeDatabase.MediaRecord>()
            val mediaStaging = File(tempDir, "media")
            for (i in 0 until mediaArr.length()) {
                val m = mediaArr.optJSONObject(i) ?: throw BridgeException("invalid_backup", "A media record is invalid.")
                val id = m.optString("id", "")
                val fileName = m.optString("fileName", "")
                if (!BridgeValidation.isValidId(id) || !FILE_NAME.matches(fileName) || fileName.contains("..")) {
                    throw BridgeException("invalid_backup", "A media file name in the backup is invalid.")
                }
                val file = File(mediaStaging, fileName)
                if (!file.isFile) throw BridgeException("invalid_backup", "The backup is missing a media file.")
                if (file.length() > BridgeValidation.MAX_MEDIA_BYTES) {
                    throw BridgeException("invalid_backup", "A media file in the backup is too large.")
                }
                val meta = Meta(id, fileName, m.optString("mime", "image/jpeg"), m.optInt("width", 0), m.optInt("height", 0), file.length())
                metas.add(meta)
                mediaRecords.add(
                    EscapeDatabase.MediaRecord(
                        meta.id, null, meta.fileName, meta.mime, meta.w, meta.h, meta.size, now
                    )
                )
            }

            // Apply: database replace is one transaction, then swap the media files.
            database.replaceAllFromBackup(projects, presets, mediaRecords)
            media.clearAllFiles()
            media.mediaDir.mkdirs()
            for (m in metas) {
                val source = File(mediaStaging, m.fileName)
                val target = File(media.mediaDir, m.fileName)
                if (!source.renameTo(target)) {
                    source.inputStream().use { input -> target.outputStream().use { output -> input.copyTo(output) } }
                }
            }
            preferences.saveSettingsJson(settings.toString())
            preferences.setLastProjectId(null)

            return JSONObject()
                .put("projects", projects.size)
                .put("presets", presets.length())
                .put("media", metas.size)
        } finally {
            runCatching { tempDir.deleteRecursively() }
        }
    }

    /** Streams a backup ZIP to a temp directory without keeping it in memory. */
    private fun extractZip(uri: Uri, tempDir: File) {
        var total = 0L
        var count = 0
        val input = appContext.contentResolver.openInputStream(uri)
            ?: throw BridgeException("invalid_backup", "Android could not open the backup file.")
        input.use { raw ->
            ZipInputStream(raw).use { zip ->
                while (true) {
                    val entry = zip.nextEntry ?: break
                    val name = entry.name
                    if (entry.isDirectory) continue
                    count += 1
                    if (count > 1100) throw BridgeException("invalid_backup", "The backup has too many files.")
                    if (name.startsWith("/") || name.contains("\\") || name.contains("..")) {
                        throw BridgeException("invalid_backup", "The backup contains an unsafe file name.")
                    }
                    val allowed = name == "backup.json" || (name.startsWith("media/") && name.indexOf('/', 6) == -1)
                    if (!allowed) throw BridgeException("invalid_backup", "The backup contains an unexpected file.")
                    val target = if (name == "backup.json") {
                        File(tempDir, "backup.json")
                    } else {
                        val dir = File(tempDir, "media").apply { mkdirs() }
                        File(dir, name.substring("media/".length))
                    }
                    val limit = if (name == "backup.json") 20L * 1024L * 1024L else BridgeValidation.MAX_MEDIA_BYTES
                    target.outputStream().use { out ->
                        val buf = ByteArray(16 * 1024)
                        var entryBytes = 0L
                        while (true) {
                            val n = zip.read(buf)
                            if (n < 0) break
                            entryBytes += n
                            total += n
                            if (entryBytes > limit) throw BridgeException("invalid_backup", "A file in the backup is too large.")
                            if (total > 250L * 1024L * 1024L) throw BridgeException("invalid_backup", "The backup is too large.")
                            out.write(buf, 0, n)
                        }
                    }
                    zip.closeEntry()
                }
            }
        }
    }

    companion object {
        const val FORMAT = "escape-backup"
        const val VERSION = 1
        private val FILE_NAME = Regex("^[A-Za-z0-9_.-]{1,80}$")
    }
}
