package io.github.monkey453qw.escape.storage

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import org.json.JSONArray
import org.json.JSONObject

/**
 * Local SQLite store for Escape.
 *
 * Chats are split into a project row and message rows. Media files live in
 * private app storage and have a media record here. Presets, settings and the
 * automation history are stored locally too. All project writes run in a
 * transaction, so a process kill leaves either the old chat or the new chat.
 *
 * Schema history:
 *   1 - Milestone 1 test_documents table.
 *   2 - Full v1 schema (projects, messages, media, presets, automation_history).
 */
class EscapeDatabase private constructor(context: Context) : SQLiteOpenHelper(
    context.applicationContext, DB_NAME, null, DB_VERSION
) {

    override fun onCreate(db: SQLiteDatabase) {
        createV2(db)
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        if (oldVersion < 2) {
            db.execSQL("DROP TABLE IF EXISTS test_documents")
            createV2(db)
        }
    }

    override fun onDowngrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // No older schema is supported after v1. Rebuild empty tables safely.
        db.execSQL("DROP TABLE IF EXISTS messages")
        db.execSQL("DROP TABLE IF EXISTS projects")
        db.execSQL("DROP TABLE IF EXISTS media")
        db.execSQL("DROP TABLE IF EXISTS presets")
        db.execSQL("DROP TABLE IF EXISTS automation_history")
        createV2(db)
    }

    private fun createV2(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY NOT NULL,
                title TEXT NOT NULL,
                skin TEXT NOT NULL,
                data TEXT NOT NULL,
                updated_at INTEGER NOT NULL,
                created_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS messages (
                project_id TEXT NOT NULL,
                id TEXT NOT NULL,
                position INTEGER NOT NULL,
                data TEXT NOT NULL,
                PRIMARY KEY (project_id, id),
                FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
            )
            """.trimIndent()
        )
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_messages_project ON messages(project_id, position)")
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS media (
                id TEXT PRIMARY KEY NOT NULL,
                project_id TEXT,
                file_name TEXT NOT NULL,
                mime TEXT NOT NULL,
                width INTEGER NOT NULL,
                height INTEGER NOT NULL,
                size INTEGER NOT NULL,
                created_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS presets (
                id TEXT PRIMARY KEY NOT NULL,
                data TEXT NOT NULL,
                position INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS automation_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at INTEGER NOT NULL,
                source TEXT NOT NULL,
                caller_name TEXT NOT NULL,
                caller_number TEXT NOT NULL,
                delay_seconds INTEGER NOT NULL,
                outcome TEXT NOT NULL,
                detail TEXT NOT NULL
            )
            """.trimIndent()
        )
    }

    /** Saves one project and its messages atomically. Returns the save time. */
    fun saveProject(project: JSONObject): Long {
        val id = project.getString("id")
        val now = System.currentTimeMillis()
        val updatedAt = project.optLong("updatedAt", now).let { if (it > 0) it else now }
        val createdAt = project.optLong("createdAt", updatedAt).let { if (it > 0) it else updatedAt }
        val messages = project.optJSONArray("messages") ?: JSONArray()

        val row = JSONObject(project.toString())
        row.remove("messages")
        row.put("updatedAt", updatedAt)
        row.put("createdAt", createdAt)

        val db = writableDatabase
        db.beginTransaction()
        try {
            val values = ContentValues().apply {
                put("id", id)
                put("title", project.optString("title", "Untitled"))
                put("skin", project.optString("skin", "whatsapp"))
                put("data", row.toString())
                put("updated_at", updatedAt)
                put("created_at", createdAt)
            }
            if (db.insertWithOnConflict("projects", null, values, SQLiteDatabase.CONFLICT_REPLACE) == -1L) {
                throw IllegalStateException("Could not save the chat.")
            }
            db.delete("messages", "project_id = ?", arrayOf(id))
            for (i in 0 until messages.length()) {
                val msg = messages.optJSONObject(i) ?: continue
                val msgId = msg.optString("id", "")
                if (msgId.isBlank()) throw IllegalStateException("A message has no id.")
                val mv = ContentValues().apply {
                    put("project_id", id)
                    put("id", msgId)
                    put("position", i)
                    put("data", msg.toString())
                }
                if (db.insertWithOnConflict("messages", null, mv, SQLiteDatabase.CONFLICT_REPLACE) == -1L) {
                    throw IllegalStateException("Could not save a message.")
                }
            }
            updateMediaProjects(db, id, project.toString())
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return updatedAt
    }

    private fun updateMediaProjects(db: SQLiteDatabase, projectId: String, text: String) {
        db.execSQL("UPDATE media SET project_id = NULL WHERE project_id = ?", arrayOf<Any>(projectId))
        val refs = MEDIA_REF.findAll(text).map { it.groupValues[1] }.toSet()
        for (ref in refs) {
            db.execSQL("UPDATE media SET project_id = ? WHERE id = ?", arrayOf<Any>(projectId, ref))
        }
    }

    fun listProjects(): List<JSONObject> {
        val out = ArrayList<JSONObject>()
        readableDatabase.query(
            "projects", arrayOf("id", "data", "updated_at", "created_at"),
            null, null, null, null, "updated_at DESC"
        ).use { cursor ->
            while (cursor.moveToNext()) {
                val obj = runCatching { JSONObject(cursor.getString(1)) }.getOrNull() ?: continue
                obj.put("id", cursor.getString(0))
                obj.put("updatedAt", cursor.getLong(2))
                obj.put("createdAt", cursor.getLong(3))
                obj.put("messages", loadMessages(cursor.getString(0)))
                out.add(obj)
            }
        }
        return out
    }

    fun getProject(id: String): JSONObject? {
        readableDatabase.query(
            "projects", arrayOf("id", "data", "updated_at", "created_at"),
            "id = ?", arrayOf(id), null, null, null
        ).use { cursor ->
            if (!cursor.moveToFirst()) return null
            val obj = runCatching { JSONObject(cursor.getString(1)) }.getOrNull() ?: return null
            obj.put("id", cursor.getString(0))
            obj.put("updatedAt", cursor.getLong(2))
            obj.put("createdAt", cursor.getLong(3))
            obj.put("messages", loadMessages(id))
            return obj
        }
    }

    private fun loadMessages(projectId: String): JSONArray {
        val arr = JSONArray()
        readableDatabase.query(
            "messages", arrayOf("data"), "project_id = ?", arrayOf(projectId),
            null, null, "position ASC"
        ).use { cursor ->
            while (cursor.moveToNext()) {
                runCatching { JSONObject(cursor.getString(0)) }.getOrNull()?.let { arr.put(it) }
            }
        }
        return arr
    }

    fun deleteProject(id: String) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            db.delete("messages", "project_id = ?", arrayOf(id))
            db.delete("projects", "id = ?", arrayOf(id))
            db.execSQL("UPDATE media SET project_id = NULL WHERE project_id = ?", arrayOf<Any>(id))
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun clearProjects() {
        val db = writableDatabase
        db.beginTransaction()
        try {
            db.delete("messages", null, null)
            db.delete("projects", null, null)
            db.execSQL("UPDATE media SET project_id = NULL")
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    /** Adds a message at [position] (-1 means append) and touches the project time. */
    fun addMessage(projectId: String, message: JSONObject, position: Int): Long {
        val db = writableDatabase
        val msgId = message.getString("id")
        val now = System.currentTimeMillis()
        db.beginTransaction()
        try {
            val existing = loadMessages(projectId)
            val list = ArrayList<JSONObject>()
            for (i in 0 until existing.length()) list.add(existing.getJSONObject(i))
            list.removeAll { it.optString("id") == msgId }
            val at = if (position in 0..list.size) position else list.size
            list.add(at, message)
            rewriteMessages(db, projectId, list)
            touchProject(db, projectId, now)
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return now
    }

    fun updateMessage(projectId: String, message: JSONObject): Long {
        val db = writableDatabase
        val msgId = message.getString("id")
        val now = System.currentTimeMillis()
        db.beginTransaction()
        try {
            val existing = loadMessages(projectId)
            var found = false
            for (i in 0 until existing.length()) {
                if (existing.getJSONObject(i).optString("id") == msgId) {
                    existing.put(i, message)
                    found = true
                    break
                }
            }
            if (!found) throw IllegalStateException("Message not found.")
            rewriteMessages(db, projectId, jsonArrayToList(existing))
            touchProject(db, projectId, now)
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return now
    }

    fun deleteMessage(projectId: String, messageId: String): Long {
        val db = writableDatabase
        val now = System.currentTimeMillis()
        db.beginTransaction()
        try {
            db.delete("messages", "project_id = ? AND id = ?", arrayOf(projectId, messageId))
            val remaining = jsonArrayToList(loadMessages(projectId))
            rewriteMessages(db, projectId, remaining)
            touchProject(db, projectId, now)
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return now
    }

    fun reorderMessages(projectId: String, orderedIds: List<String>): Long {
        val db = writableDatabase
        val now = System.currentTimeMillis()
        db.beginTransaction()
        try {
            val byId = jsonArrayToList(loadMessages(projectId)).associateBy { it.getString("id") }
            val ordered = ArrayList<JSONObject>()
            for (id in orderedIds) byId[id]?.let { ordered.add(it) }
            for (msg in byId.values) if (ordered.none { it.getString("id") == msg.getString("id") }) ordered.add(msg)
            rewriteMessages(db, projectId, ordered)
            touchProject(db, projectId, now)
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return now
    }

    private fun jsonArrayToList(arr: JSONArray): ArrayList<JSONObject> {
        val list = ArrayList<JSONObject>()
        for (i in 0 until arr.length()) arr.optJSONObject(i)?.let { list.add(it) }
        return list
    }

    private fun rewriteMessages(db: SQLiteDatabase, projectId: String, messages: List<JSONObject>) {
        db.delete("messages", "project_id = ?", arrayOf(projectId))
        for ((index, msg) in messages.withIndex()) {
            val mv = ContentValues().apply {
                put("project_id", projectId)
                put("id", msg.getString("id"))
                put("position", index)
                put("data", msg.toString())
            }
            db.insertWithOnConflict("messages", null, mv, SQLiteDatabase.CONFLICT_REPLACE)
        }
    }

    private fun touchProject(db: SQLiteDatabase, projectId: String, now: Long) {
        val values = ContentValues().apply { put("updated_at", now) }
        db.update("projects", values, "id = ?", arrayOf(projectId))
        val data = getProjectDataString(db, projectId)
        if (data != null) {
            val obj = runCatching { JSONObject(data) }.getOrNull()
            if (obj != null) {
                obj.put("updatedAt", now)
                db.update("projects", ContentValues().apply { put("data", obj.toString()) }, "id = ?", arrayOf(projectId))
            }
        }
    }

    private fun getProjectDataString(db: SQLiteDatabase, id: String): String? {
        db.query("projects", arrayOf("data"), "id = ?", arrayOf(id), null, null, null).use { c ->
            return if (c.moveToFirst()) c.getString(0) else null
        }
    }

    /** Replaces all chats, presets and media rows in one transaction (backup import). */
    fun replaceAllFromBackup(projects: List<JSONObject>, presets: JSONArray, mediaRecords: List<MediaRecord>) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            db.delete("messages", null, null)
            db.delete("projects", null, null)
            db.delete("media", null, null)
            db.delete("presets", null, null)
            val now = System.currentTimeMillis()
            for (m in mediaRecords) {
                val mv = ContentValues().apply {
                    put("id", m.id)
                    put("project_id", null as String?)
                    put("file_name", m.fileName)
                    put("mime", m.mime)
                    put("width", m.width)
                    put("height", m.height)
                    put("size", m.size)
                    put("created_at", m.createdAt)
                }
                if (db.insertWithOnConflict("media", null, mv, SQLiteDatabase.CONFLICT_REPLACE) == -1L) {
                    throw IllegalStateException("Could not save media.")
                }
            }
            for (p in projects) {
                val id = p.getString("id")
                val updatedAt = p.optLong("updatedAt", now).let { if (it > 0) it else now }
                val createdAt = p.optLong("createdAt", updatedAt).let { if (it > 0) it else updatedAt }
                val messages = p.optJSONArray("messages") ?: JSONArray()
                val row = JSONObject(p.toString())
                row.remove("messages")
                row.put("updatedAt", updatedAt)
                row.put("createdAt", createdAt)
                val values = ContentValues().apply {
                    put("id", id)
                    put("title", p.optString("title", "Untitled"))
                    put("skin", p.optString("skin", "whatsapp"))
                    put("data", row.toString())
                    put("updated_at", updatedAt)
                    put("created_at", createdAt)
                }
                if (db.insertWithOnConflict("projects", null, values, SQLiteDatabase.CONFLICT_REPLACE) == -1L) {
                    throw IllegalStateException("Could not save the chat.")
                }
                for (i in 0 until messages.length()) {
                    val msg = messages.optJSONObject(i) ?: continue
                    val msgId = msg.optString("id", "")
                    if (msgId.isBlank()) throw IllegalStateException("A message has no id.")
                    val mv = ContentValues().apply {
                        put("project_id", id)
                        put("id", msgId)
                        put("position", i)
                        put("data", msg.toString())
                    }
                    if (db.insertWithOnConflict("messages", null, mv, SQLiteDatabase.CONFLICT_REPLACE) == -1L) {
                        throw IllegalStateException("Could not save a message.")
                    }
                }
                updateMediaProjects(db, id, p.toString())
            }
            for (i in 0 until presets.length()) {
                val p = presets.optJSONObject(i) ?: continue
                val values = ContentValues().apply {
                    put("id", p.getString("id"))
                    put("data", p.toString())
                    put("position", i)
                    put("updated_at", now)
                }
                db.insertWithOnConflict("presets", null, values, SQLiteDatabase.CONFLICT_REPLACE)
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun listPresets(): JSONArray {
        val arr = JSONArray()
        readableDatabase.query("presets", arrayOf("data"), null, null, null, null, "position ASC").use { c ->
            while (c.moveToNext()) runCatching { JSONObject(c.getString(0)) }.getOrNull()?.let { arr.put(it) }
        }
        return arr
    }

    fun savePresets(presets: JSONArray) {
        val db = writableDatabase
        val now = System.currentTimeMillis()
        db.beginTransaction()
        try {
            db.delete("presets", null, null)
            for (i in 0 until presets.length()) {
                val p = presets.optJSONObject(i) ?: continue
                val values = ContentValues().apply {
                    put("id", p.getString("id"))
                    put("data", p.toString())
                    put("position", i)
                    put("updated_at", now)
                }
                db.insertWithOnConflict("presets", null, values, SQLiteDatabase.CONFLICT_REPLACE)
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun clearPresets() {
        writableDatabase.delete("presets", null, null)
    }

    fun addHistory(source: String, callerName: String, callerNumber: String, delay: Int, outcome: String, detail: String) {
        val values = ContentValues().apply {
            put("created_at", System.currentTimeMillis())
            put("source", source)
            put("caller_name", callerName)
            put("caller_number", callerNumber)
            put("delay_seconds", delay)
            put("outcome", outcome)
            put("detail", detail.take(240))
        }
        writableDatabase.insert("automation_history", null, values)
    }

    fun listHistory(limit: Int = 30): JSONArray {
        val arr = JSONArray()
        readableDatabase.query(
            "automation_history",
            arrayOf("id", "created_at", "source", "caller_name", "caller_number", "delay_seconds", "outcome", "detail"),
            null, null, null, null, "created_at DESC", limit.coerceIn(1, 100).toString()
        ).use { c ->
            while (c.moveToNext()) {
                arr.put(
                    JSONObject()
                        .put("id", c.getLong(0))
                        .put("createdAt", c.getLong(1))
                        .put("source", c.getString(2))
                        .put("callerName", c.getString(3))
                        .put("callerNumber", c.getString(4))
                        .put("delaySeconds", c.getInt(5))
                        .put("outcome", c.getString(6))
                        .put("detail", c.getString(7))
                )
            }
        }
        return arr
    }

    fun clearHistory() {
        writableDatabase.delete("automation_history", null, null)
    }

    /** Media insert/update used after a picked image is stored in private storage. */
    fun upsertMedia(id: String, fileName: String, mime: String, width: Int, height: Int, size: Long) {
        val values = ContentValues().apply {
            put("id", id)
            put("project_id", null as String?)
            put("file_name", fileName)
            put("mime", mime)
            put("width", width)
            put("height", height)
            put("size", size)
            put("created_at", System.currentTimeMillis())
        }
        writableDatabase.insertWithOnConflict("media", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    /** Returns media metadata (file name, mime) for a media id. */
    fun getMedia(id: String): MediaRecord? {
        readableDatabase.query(
            "media", arrayOf("id", "project_id", "file_name", "mime", "width", "height", "size", "created_at"),
            "id = ?", arrayOf(id), null, null, null
        ).use { c ->
            if (!c.moveToFirst()) return null
            return MediaRecord(
                id = c.getString(0),
                projectId = c.getString(1),
                fileName = c.getString(2),
                mime = c.getString(3),
                width = c.getInt(4),
                height = c.getInt(5),
                size = c.getLong(6),
                createdAt = c.getLong(7)
            )
        }
    }

    fun listMedia(): List<MediaRecord> {
        val out = ArrayList<MediaRecord>()
        readableDatabase.query(
            "media", arrayOf("id", "project_id", "file_name", "mime", "width", "height", "size", "created_at"),
            null, null, null, null, "created_at DESC"
        ).use { c ->
            while (c.moveToNext()) {
                out.add(
                    MediaRecord(
                        c.getString(0), c.getString(1), c.getString(2), c.getString(3),
                        c.getInt(4), c.getInt(5), c.getLong(6), c.getLong(7)
                    )
                )
            }
        }
        return out
    }

    fun deleteMedia(id: String) {
        writableDatabase.delete("media", "id = ?", arrayOf(id))
    }

    fun clearMedia() {
        writableDatabase.delete("media", null, null)
    }

    /** Returns media records currently linked to one project. */
    fun listProjectMedia(projectId: String): List<MediaRecord> {
        val out = ArrayList<MediaRecord>()
        readableDatabase.query(
            "media", arrayOf("id", "project_id", "file_name", "mime", "width", "height", "size", "created_at"),
            "project_id = ?", arrayOf(projectId), null, null, "created_at DESC"
        ).use { c ->
            while (c.moveToNext()) {
                out.add(
                    MediaRecord(
                        c.getString(0), c.getString(1), c.getString(2), c.getString(3),
                        c.getInt(4), c.getInt(5), c.getLong(6), c.getLong(7)
                    )
                )
            }
        }
        return out
    }

    data class MediaRecord(
        val id: String,
        val projectId: String?,
        val fileName: String,
        val mime: String,
        val width: Int,
        val height: Int,
        val size: Long,
        val createdAt: Long
    )

    companion object {
        @Volatile
        private var instance: EscapeDatabase? = null

        fun getInstance(context: Context): EscapeDatabase {
            return instance ?: synchronized(this) {
                instance ?: EscapeDatabase(context.applicationContext).also { instance = it }
            }
        }

        const val DB_NAME = "escape.db"
        const val DB_VERSION = 2
        private val MEDIA_REF = Regex("media:([A-Za-z0-9_-]{6,48})")
    }
}
