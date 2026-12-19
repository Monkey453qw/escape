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
 * Writes are committed before the bridge call returns.
 */
class EscapePreferences(context: Context) {

    private val appContext = context.applicationContext

    fun settingsJson(): String = runBlocking {
        appContext.escapeDataStore.data.first()[KEY_SETTINGS] ?: "{}"
    }

    fun saveSettingsJson(json: String): Boolean = runBlocking {
        appContext.escapeDataStore.edit { prefs -> prefs[KEY_SETTINGS] = json }
        true
    }

    fun clearSettings() {
        runBlocking { appContext.escapeDataStore.edit { it.remove(KEY_SETTINGS) } }
    }

    fun lastProjectId(): String? = runBlocking {
        appContext.escapeDataStore.data.first()[KEY_LAST_PROJECT]?.takeIf { it.isNotBlank() }
    }

    fun setLastProjectId(id: String?) {
        runBlocking {
            appContext.escapeDataStore.edit { prefs ->
                if (id.isNullOrBlank()) prefs.remove(KEY_LAST_PROJECT) else prefs[KEY_LAST_PROJECT] = id
            }
        }
    }

    fun onboardingDone(): Boolean = runBlocking {
        appContext.escapeDataStore.data.first()[KEY_ONBOARDING] ?: false
    }

    fun setOnboardingDone(done: Boolean) {
        runBlocking { appContext.escapeDataStore.edit { it[KEY_ONBOARDING] = done } }
    }

    fun setString(key: String, value: String) {
        runBlocking { appContext.escapeDataStore.edit { it[stringPreferencesKey(key)] = value } }
    }

    fun getString(key: String): String? = runBlocking {
        appContext.escapeDataStore.data.first()[stringPreferencesKey(key)]
    }

    fun setBool(key: String, value: Boolean) {
        runBlocking { appContext.escapeDataStore.edit { it[booleanPreferencesKey(key)] = value } }
    }

    fun getBool(key: String, default: Boolean = false): Boolean = runBlocking {
        appContext.escapeDataStore.data.first()[booleanPreferencesKey(key)] ?: default
    }

    companion object {
        private val KEY_SETTINGS = stringPreferencesKey("settings_json")
        private val KEY_LAST_PROJECT = stringPreferencesKey("last_project_id")
        private val KEY_ONBOARDING = booleanPreferencesKey("call_onboarding_done")
    }
}
