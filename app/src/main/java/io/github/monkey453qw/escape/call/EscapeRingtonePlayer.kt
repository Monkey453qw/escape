package io.github.monkey453qw.escape.call

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import io.github.monkey453qw.escape.R

/**
 * Plays Escape's own ringtone for "Classic ring" and "Soft pulse".
 *
 * "System default" lets the phone's dialer ring, and "Silent" plays nothing.
 * This keeps the choice real without adding a microphone or audio permission.
 */
object EscapeRingtonePlayer {

    private var player: MediaPlayer? = null

    @Synchronized
    fun start(context: Context, choice: String, volumePercent: Int, loop: Boolean, respectSystemVolume: Boolean) {
        stop()
        if (choice != "Classic ring" && choice != "Soft pulse") return

        val resId = if (choice == "Soft pulse") R.raw.soft_pulse else R.raw.classic_ring
        val appContext = context.applicationContext
        val mp = MediaPlayer()
        try {
            mp.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            appContext.resources.openRawResourceFd(resId).use { afd ->
                mp.setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
            }
            mp.isLooping = loop
            val gain = if (respectSystemVolume) 1f else (volumePercent.coerceIn(0, 100) / 100f)
            mp.setVolume(gain, gain)
            mp.prepare()
            mp.start()
        } catch (t: Throwable) {
            runCatching { mp.release() }
            return
        }
        player = mp
    }

    @Synchronized
    fun stop() {
        val p = player
        player = null
        if (p != null) {
            runCatching { if (p.isPlaying) p.stop() }
            runCatching { p.release() }
        }
    }
}
