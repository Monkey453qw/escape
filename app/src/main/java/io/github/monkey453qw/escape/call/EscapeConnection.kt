package io.github.monkey453qw.escape.call

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.telecom.Connection
import android.telecom.DisconnectCause
import android.telecom.PhoneAccount
import android.telecom.TelecomManager
import io.github.monkey453qw.escape.bridge.BridgeValidation

/**
 * One simulated incoming call.
 *
 * Adapted from DDOneApps/Phony (FakeConnection.kt), GPLv3.
 * Modifications: Escape package, sound and audio routing removed, no IVR,
 * recording, TTS or snooze. Answered calls stay active and silent until the
 * user ends them in the phone UI. Unanswered calls end after the locked 30
 * second timeout. Optional Escape ringtone, vibration and auto-end are bounded.
 */
class EscapeConnection(
    private val requestId: String?,
    private val callerName: String,
    private val callerNumber: String,
    ringTimeoutSeconds: Int,
    private val callerPhoto: String = "",
    private val vibrate: Boolean = true,
    private val ringtone: String = "System default",
    private val loopRingtone: Boolean = true,
    private val ringVolume: Int = 80,
    private val respectSystemVolume: Boolean = true,
    private val autoEnd: Boolean = false,
    private val autoEndSeconds: Int = 60
) : Connection() {

    private val handler = Handler(Looper.getMainLooper())
    private var answered = false
    private var finished = false
    private val appContext: Context? = null

    private val timeoutRunnable = Runnable {
        if (!answered && !finished) {
            finish(DisconnectCause(DisconnectCause.MISSED))
            EscapeCallStateStore.onMissed(requestId)
        }
    }

    private val autoEndRunnable = Runnable {
        if (answered && !finished) {
            finish(DisconnectCause(DisconnectCause.LOCAL))
            EscapeCallStateStore.onDisconnected(requestId, "auto_ended")
        }
    }

    init {
        val address = if (callerNumber.isNotBlank()) {
            Uri.fromParts(PhoneAccount.SCHEME_TEL, callerNumber, null)
        } else {
            Uri.EMPTY
        }
        setAddress(address, TelecomManager.PRESENTATION_ALLOWED)
        setCallerDisplayName(callerName, TelecomManager.PRESENTATION_ALLOWED)
        setConnectionCapabilities(CAPABILITY_MUTE)
        setAudioModeIsVoip(true)
        setInitializing()
        setRinging()
        EscapeCallStateStore.onRinging(requestId, callerName, callerNumber, callerPhoto)
        handler.postDelayed(timeoutRunnable, ringTimeoutSeconds.coerceIn(5, 60) * 1000L)
        startAlertIfPossible()
    }

    private fun startAlertIfPossible() {
        // Ringtone and vibration are started by the connection service once
        // Android has bound this connection to a Context.
        val ctx = connectionContext
        if (ctx != null) {
            CallVibration.start(ctx, vibrate && !answered && !finished)
            EscapeRingtonePlayer.start(ctx, ringtone, ringVolume, loopRingtone, respectSystemVolume)
        }
    }

    private var connectionContext: Context? = null

    /** Called by the service right after creation so ringtone and vibration can run. */
    fun attachContext(context: Context) {
        connectionContext = context.applicationContext
        startAlertIfPossible()
    }

    override fun onAnswer() {
        if (finished) return
        handler.removeCallbacks(timeoutRunnable)
        answered = true
        stopAlerts()
        // No media, no tone, no audio mode change: the call is active and silent.
        setActive()
        EscapeCallStateStore.onAnswered(requestId)
        if (autoEnd) {
            handler.postDelayed(autoEndRunnable, autoEndSeconds.coerceIn(10, 600) * 1000L)
        }
    }

    override fun onReject() {
        if (finished) return
        handler.removeCallbacks(timeoutRunnable)
        stopAlerts()
        finish(DisconnectCause(DisconnectCause.REJECTED))
        EscapeCallStateStore.onRejected(requestId)
    }

    override fun onDisconnect() {
        if (finished) return
        handler.removeCallbacks(timeoutRunnable)
        handler.removeCallbacks(autoEndRunnable)
        stopAlerts()
        finish(DisconnectCause(DisconnectCause.LOCAL))
        EscapeCallStateStore.onDisconnected(requestId, if (answered) "ended_by_user" else "ended_before_answer")
    }

    override fun onAbort() {
        if (finished) return
        handler.removeCallbacks(timeoutRunnable)
        stopAlerts()
        finish(DisconnectCause(DisconnectCause.CANCELED))
        EscapeCallStateStore.onDisconnected(requestId, "aborted")
    }

    private fun stopAlerts() {
        EscapeRingtonePlayer.stop()
        CallVibration.stop()
    }

    private fun finish(cause: DisconnectCause) {
        if (finished) return
        finished = true
        handler.removeCallbacks(timeoutRunnable)
        handler.removeCallbacks(autoEndRunnable)
        stopAlerts()
        setDisconnected(cause)
        destroy()
    }
}
