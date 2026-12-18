package io.github.monkey453qw.escape.storage

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first

private val Context.escapeDataStore: DataStore<Preferences> by preferencesDataStore(name = "escape_prefs")

data class PreferenceSnapshot(
    val saveCount: Int,
    val lastSavedAt: Long,
    val lastSavedTitle: String
)

/**
 * DataStore preferences for Escape. Milestone 1 records the storage-test
 * saves so the page can show that preferences persist across restarts too.
 */
class EscapePreferences(context: Context) {

    private val appContext = context.applicationContext

    suspend fun recordSave(savedAt: Long, title: String) {
        appContext.escapeDataStore.edit { prefs ->
            prefs[KEY_SAVE_COUNT] = (prefs[KEY_SAVE_COUNT] ?: 0) + 1
            prefs[KEY_LAST_SAVED_AT] = savedAt
            prefs[KEY_LAST_SAVED_TITLE] = title
        }
    }

    suspend fun snapshot(): PreferenceSnapshot {
        val prefs = appContext.escapeDataStore.data.first()
        return PreferenceSnapshot(
            saveCount = prefs[KEY_SAVE_COUNT] ?: 0,
            lastSavedAt = prefs[KEY_LAST_SAVED_AT] ?: 0L,
            lastSavedTitle = prefs[KEY_LAST_SAVED_TITLE] ?: ""
        )
    }

    companion object {
        private val KEY_SAVE_COUNT = intPreferencesKey("save_count")
        private val KEY_LAST_SAVED_AT = longPreferencesKey("last_saved_at")
        private val KEY_LAST_SAVED_TITLE = stringPreferencesKey("last_saved_title")
    }
}
