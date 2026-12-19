package io.github.monkey453qw.escape.triggers

import android.content.Intent
import android.graphics.drawable.Icon
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import io.github.monkey453qw.escape.MainActivity
import io.github.monkey453qw.escape.R
import io.github.monkey453qw.escape.storage.EscapePreferences
import org.json.JSONObject

/**
 * Quick Settings tile. A tap opens Escape with the fake-call trigger action.
 * Escape then follows the require-confirmation and quick-trigger settings.
 */
class EscapeTileService : TileService() {

    override fun onStartListening() {
        super.onStartListening()
        val settings = runCatching { JSONObject(EscapePreferences(this).settingsJson()) }.getOrElse { JSONObject() }
        val enabled = settings.optBoolean("quickTriggers", true) && settings.optBoolean("callEngine", true)
        val tile = qsTile ?: return
        tile.state = if (enabled) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        tile.label = "Fake call"
        tile.icon = Icon.createWithResource(this, R.drawable.ic_stat_call)
        tile.updateTile()
    }

    override fun onClick() {
        super.onClick()
        val intent = Intent(this, MainActivity::class.java).apply {
            action = MainActivity.ACTION_TRIGGER_FAKE_CALL
            putExtra(MainActivity.EXTRA_TRIGGER_SOURCE, "tile")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        @Suppress("DEPRECATION")
        startActivityAndCollapse(intent)
    }
}
