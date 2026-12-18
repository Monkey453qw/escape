package io.github.monkey453qw.escape

import android.app.Application
import io.github.monkey453qw.escape.call.EscapeCallManager

class EscapeApp : Application() {

    override fun onCreate() {
        super.onCreate()
        // Register the Telecom account as early as possible. The user still
        // enables it in phone settings on first use.
        EscapeCallManager(this).registerOrUpdateAccount()
    }
}
