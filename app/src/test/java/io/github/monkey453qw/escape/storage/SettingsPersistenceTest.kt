package io.github.monkey453qw.escape.storage

import io.github.monkey453qw.escape.bridge.BridgeValidation
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** JVM checks for the settings payload stored by DataStore and copied to backups. */
class SettingsPersistenceTest {

    @Test
    fun settingsSurviveASaveAndLoadRoundTrip() {
        val original = JSONObject()
            .put("density", "Compact")
            .put("motion", "Reduced")
            .put("contrast", true)
            .put("autosave", true)
            .put("statusBar", false)
            .put("watermark", false)
            .put("quality", 95)
            .put("filePrefix", "escape_")
            .put("defaultDelay", "30 sec")
            .put("ringtone", "Soft pulse")
            .put("ringVolume", 60)
            .put("appLock", true)
            .put("neutralPreview", true)
            .put("timeFormat", "24-hour")
            .put("dateFormat", "DD-MM-YYYY")
            .put("_recentClearedAt", 1766000000000L)
            .put("_recentView", "list")

        // DataStore stores the serialized JSON string; backups do the same.
        val stored = BridgeValidation.parseSettings(original.toString()).toString()
        val loaded = BridgeValidation.parseSettings(stored)
        for (key in original.keys()) {
            assertEquals("Setting $key changed", original.get(key).toString(), loaded.get(key).toString())
        }
        assertFalse(loaded.getBoolean("statusBar"))
        assertTrue(loaded.getBoolean("appLock"))
        assertEquals("30 sec", loaded.getString("defaultDelay"))
        assertEquals(1766000000000L, loaded.getLong("_recentClearedAt"))
    }

    @Test
    fun emptySettingsLoadAsDefaultsOnThePage() {
        // A fresh install has no stored settings. The page fills defaults for
        // every missing key, so an empty object is valid and safe to store.
        val loaded = BridgeValidation.parseSettings("{}")
        assertEquals(0, loaded.length())
    }
}
