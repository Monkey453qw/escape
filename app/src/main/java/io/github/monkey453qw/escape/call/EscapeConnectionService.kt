package io.github.monkey453qw.escape.call

import android.app.Application
import android.telecom.Connection
import android.telecom.ConnectionRequest
import android.telecom.ConnectionService
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import android.util.Log
import io.github.monkey453qw.escape.bridge.BridgeValidation

/**
 * System-managed Telecom ConnectionService.
 *
 * Adapted from DDOneApps/Phony (FakeCallConnectionService.kt), GPLv3.
 * Modifications: Escape package, no audio/IVR/recording, always returns a
 * silent EscapeConnection with a bounded ring timeout, optional Escape
 * ringtone/vibration/auto-end from validated extras, reports failures.
 */
class EscapeConnectionService : ConnectionService() {

    override fun onCreateIncomingConnection(
        connectionManagerPhoneAccount: PhoneAccountHandle,
        request: ConnectionRequest
    ): Connection {
        val extras = request.extras?.getBundle(TelecomManager.EXTRA_INCOMING_CALL_EXTRAS)
        if (extras?.getBoolean(EscapeCallManager.EXTRA_ACCOUNT_PROBE, false) == true) {
            return Connection.createCanceledConnection()
        }
        val number = request.address?.schemeSpecificPart?.takeIf { it.isNotBlank() }
            ?: extras?.getString(EscapeCallManager.EXTRA_CALLER_NUMBER).orEmpty()
        val name = extras?.getString(EscapeCallManager.EXTRA_CALLER_NAME).orEmpty().ifBlank { number }
        val requestId = extras?.getString(EscapeCallManager.EXTRA_REQUEST_ID)?.takeIf { it.isNotBlank() }
        val ringTimeout = extras?.getInt(
            EscapeCallManager.EXTRA_RING_TIMEOUT_SECONDS,
            BridgeValidation.RING_TIMEOUT_SECONDS
        ) ?: BridgeValidation.RING_TIMEOUT_SECONDS
        var ringtone = extras?.getString(EscapeCallManager.EXTRA_RINGTONE) ?: "System default"
        if (!BridgeValidation.ALLOWED_RINGTONES.contains(ringtone)) ringtone = "System default"

        val connection = EscapeConnection(
            requestId = requestId,
            callerName = name,
            callerNumber = number,
            ringTimeoutSeconds = ringTimeout,
            callerPhoto = extras?.getString(EscapeCallManager.EXTRA_CALLER_PHOTO).orEmpty(),
            vibrate = extras?.getBoolean(EscapeCallManager.EXTRA_VIBRATE, true) ?: true,
            ringtone = ringtone,
            loopRingtone = extras?.getBoolean(EscapeCallManager.EXTRA_LOOP_RINGTONE, true) ?: true,
            ringVolume = extras?.getInt(EscapeCallManager.EXTRA_RING_VOLUME, 80) ?: 80,
            respectSystemVolume = extras?.getBoolean(EscapeCallManager.EXTRA_RESPECT_VOLUME, true) ?: true,
            autoEnd = extras?.getBoolean(EscapeCallManager.EXTRA_AUTO_END, false) ?: false,
            autoEndSeconds = extras?.getInt(EscapeCallManager.EXTRA_AUTO_END_SECONDS, 60) ?: 60
        )
        connection.attachContext(applicationContext as Application)
        return connection
    }

    override fun onCreateIncomingConnectionFailed(
        connectionManagerPhoneAccount: PhoneAccountHandle,
        request: ConnectionRequest
    ) {
        Log.w(TAG, "Telecom rejected the incoming connection request")
        EscapeCallStateStore.callFailed(
            null, "", "", "connection_failed", "Android rejected the incoming call request."
        )
    }

    companion object {
        private const val TAG = "EscapeConnectionSvc"
    }
}
