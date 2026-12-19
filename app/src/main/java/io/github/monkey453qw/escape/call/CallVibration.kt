package io.github.monkey453qw.escape.call

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/** Small bounded vibration helper for the optional "vibrate on incoming call" choice. */
object CallVibration {

    private var vibrator: Vibrator? = null

    fun start(context: Context, enabled: Boolean) {
        stop()
        if (!enabled) return
        val v = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val manager = context.applicationContext.getSystemService(VibratorManager::class.java)
            manager?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.applicationContext.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        } ?: return
        if (!v.hasVibrator()) return
        runCatching {
            v.vibrate(
                VibrationEffect.createWaveform(
                    longArrayOf(0, 450, 350, 450, 350, 450, 700, 450, 350, 450),
                    -1
                )
            )
        }
        vibrator = v
    }

    fun stop() {
        runCatching { vibrator?.cancel() }
        vibrator = null
    }
}
