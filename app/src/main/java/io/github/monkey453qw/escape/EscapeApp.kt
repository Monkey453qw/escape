package io.github.monkey453qw.escape

import android.app.Application
import io.github.monkey453qw.escape.call.EscapeCallManager
import io.github.monkey453qw.escape.storage.EscapePreferences

class EscapeApp : Application() {

    override fun onCreate() {
        super.onCreate()
        // Warm the settings cache once per process.
        EscapePreferences(this)
        // Register the Telecom account as early as possible. The user still
        // enables it in phone settings on first use.
        EscapeCallManager(this).registerOrUpdateAccount()
    }
}
