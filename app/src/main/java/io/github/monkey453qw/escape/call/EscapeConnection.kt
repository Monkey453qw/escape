package io.github.monkey453qw.escape.call

import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.telecom.Connection
import android.telecom.DisconnectCause
import android.telecom.PhoneAccount
import android.telecom.TelecomManager

/**
 * One simulated incoming call.
 *
 * Adapted from DDOneApps/Phony (FakeConnection.kt), GPLv3.
 * Modifications: Escape package, sound and audio routing removed, no IVR,
 * recording, TTS or snooze. Answered calls stay active and silent until the
 * user ends them in the phone UI. Unanswered calls end after the ring timeout.
 */
class EscapeConnection(
    private val requestId: String?,
    private val callerName: String,
    private val callerNumber: String,
    ringTimeoutSeconds: Int
) : Connection() {

    private val handler = Handler(Looper.getMainLooper())
    private var answered = false
    private var finished = false

    private val timeoutRunnable = Runnable {
        if (!answered && !finished) {
            finish(DisconnectCause(DisconnectCause.MISSED))
            EscapeCallStateStore.onMissed(requestId)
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
        EscapeCallStateStore.onRinging(requestId, callerName, callerNumber)
        handler.postDelayed(timeoutRunnable, ringTimeoutSeconds.coerceAtLeast(1) * 1000L)
    }

    override fun onAnswer() {
        if (finished) return
        handler.removeCallbacks(timeoutRunnable)
        answered = true
        // No media, no tone, no audio mode change: the call is active and silent.
        setActive()
        EscapeCallStateStore.onAnswered(requestId)
    }

    override fun onReject() {
        if (finished) return
        finish(DisconnectCause(DisconnectCause.REJECTED))
        EscapeCallStateStore.onRejected(requestId)
    }

    override fun onDisconnect() {
        if (finished) return
        finish(DisconnectCause(DisconnectCause.LOCAL))
        EscapeCallStateStore.onDisconnected(requestId, if (answered) "ended_by_user" else "ended_before_answer")
    }

    override fun onAbort() {
        if (finished) return
        finish(DisconnectCause(DisconnectCause.CANCELED))
        EscapeCallStateStore.onDisconnected(requestId, "aborted")
    }

    override fun onDestroy() {
        handler.removeCallbacks(timeoutRunnable)
        super.onDestroy()
    }

    private fun finish(cause: DisconnectCause) {
        if (finished) return
        finished = true
        handler.removeCallbacks(timeoutRunnable)
        setDisconnected(cause)
        destroy()
    }
}
