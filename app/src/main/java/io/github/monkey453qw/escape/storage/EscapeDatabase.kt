package io.github.monkey453qw.escape.storage

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

/** One saved test document. Milestone 1 stores a single row (id = 1). */
data class SavedDocument(
    val id: Long,
    val title: String,
    val body: String,
    val updatedAt: Long
)

/**
 * SQLite storage for Escape. Structured chat data lives here (SQLite through
 * SQLiteOpenHelper in Milestone 1; the plan allows Room/SQLite).
 */
class EscapeDatabase(context: Context) :
    SQLiteOpenHelper(context.applicationContext, DB_NAME, null, DB_VERSION) {

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            "CREATE TABLE $TABLE_DOCUMENTS (" +
                "id INTEGER PRIMARY KEY, " +
                "title TEXT NOT NULL, " +
                "body TEXT NOT NULL, " +
                "updated_at INTEGER NOT NULL)"
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // Version 1 is the first schema. Future migrations go here.
    }

    /** Inserts or replaces the test document. Returns the save time in millis. */
    fun saveTestDocument(title: String, body: String): Long {
        val now = System.currentTimeMillis()
        val values = ContentValues().apply {
            put(COLUMN_ID, TEST_DOCUMENT_ID)
            put(COLUMN_TITLE, title)
            put(COLUMN_BODY, body)
            put(COLUMN_UPDATED_AT, now)
        }
        val rowId = writableDatabase.insertWithOnConflict(
            TABLE_DOCUMENTS, null, values, SQLiteDatabase.CONFLICT_REPLACE
        )
        if (rowId == -1L) throw IllegalStateException("SQLite could not save the test document.")
        return now
    }

    /** Reads the test document, or null when nothing has been saved yet. */
    fun loadTestDocument(): SavedDocument? {
        readableDatabase.query(
            TABLE_DOCUMENTS,
            arrayOf(COLUMN_ID, COLUMN_TITLE, COLUMN_BODY, COLUMN_UPDATED_AT),
            "$COLUMN_ID = ?",
            arrayOf(TEST_DOCUMENT_ID.toString()),
            null, null, null
        ).use { cursor ->
            if (!cursor.moveToFirst()) return null
            return SavedDocument(
                id = cursor.getLong(0),
                title = cursor.getString(1),
                body = cursor.getString(2),
                updatedAt = cursor.getLong(3)
            )
        }
    }

    companion object {
        const val DB_NAME = "escape.db"
        const val DB_VERSION = 1
        const val TEST_DOCUMENT_ID = 1L
        private const val TABLE_DOCUMENTS = "test_documents"
        private const val COLUMN_ID = "id"
        private const val COLUMN_TITLE = "title"
        private const val COLUMN_BODY = "body"
        private const val COLUMN_UPDATED_AT = "updated_at"
    }
}
