package io.github.monkey453qw.escape.storage

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking

private val Context.escapeDataStore: DataStore<Preferences> by preferencesDataStore(name = "escape_prefs")

/**
 * DataStore preferences for Escape: the full settings object (JSON), the last
 * editor session id, calling-account onboarding state and a few flags.
 *
 * The first read happens once when the app process starts. Reads after that
 * come from an in-memory cache so the main thread never waits on DataStore.
 * Writes are committed before the bridge call returns and update the cache.
 */
class EscapePreferences(context: Context) {

    private val appContext = context.applicationContext

    init {
        current()
    }

    private fun current(): Preferences {
        sharedCache?.let { return it }
        synchronized(CACHE_LOCK) {
            sharedCache?.let { return it }
            val loaded = runBlocking { appContext.escapeDataStore.data.first() }
            sharedCache = loaded
            return loaded
        }
    }

    private fun updateCache(prefs: Preferences) {
        sharedCache = prefs
    }

    fun settingsJson(): String = current()[KEY_SETTINGS] ?: "{}"

    fun saveSettingsJson(json: String): Boolean {
        updateCache(runBlocking {
            appContext.escapeDataStore.edit { prefs -> prefs[KEY_SETTINGS] = json }
        })
        return true
    }

    fun clearSettings() {
        updateCache(runBlocking {
            appContext.escapeDataStore.edit { it.remove(KEY_SETTINGS) }
        })
    }

    fun lastProjectId(): String? =
        current()[KEY_LAST_PROJECT]?.takeIf { it.isNotBlank() }

    fun setLastProjectId(id: String?) {
        updateCache(runBlocking {
            appContext.escapeDataStore.edit { prefs ->
                if (id.isNullOrBlank()) prefs.remove(KEY_LAST_PROJECT) else prefs[KEY_LAST_PROJECT] = id
            }
        })
    }

    fun onboardingDone(): Boolean =
        current()[KEY_ONBOARDING] ?: false

    fun setOnboardingDone(done: Boolean) {
        updateCache(runBlocking {
            appContext.escapeDataStore.edit { it[KEY_ONBOARDING] = done }
        })
    }

    fun setString(key: String, value: String) {
        updateCache(runBlocking {
            appContext.escapeDataStore.edit { it[stringPreferencesKey(key)] = value }
        })
    }

    fun getString(key: String): String? =
        current()[stringPreferencesKey(key)]

    fun setBool(key: String, value: Boolean) {
        updateCache(runBlocking {
            appContext.escapeDataStore.edit { it[booleanPreferencesKey(key)] = value }
        })
    }

    fun getBool(key: String, default: Boolean = false): Boolean =
        current()[booleanPreferencesKey(key)] ?: default

    companion object {
        private val CACHE_LOCK = Any()
        @Volatile
        private var sharedCache: Preferences? = null
        private val KEY_SETTINGS = stringPreferencesKey("settings_json")
        private val KEY_LAST_PROJECT = stringPreferencesKey("last_project_id")
        private val KEY_ONBOARDING = booleanPreferencesKey("call_onboarding_done")
    }
}
