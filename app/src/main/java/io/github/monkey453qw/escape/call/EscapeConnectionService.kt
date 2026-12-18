package io.github.monkey453qw.escape.call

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
 * silent EscapeConnection with a bounded ring timeout, reports failures.
 */
class EscapeConnectionService : ConnectionService() {

    override fun onCreateIncomingConnection(
        connectionManagerPhoneAccount: PhoneAccountHandle,
        request: ConnectionRequest
    ): Connection {
        val extras = request.extras?.getBundle(TelecomManager.EXTRA_INCOMING_CALL_EXTRAS)
        val number = request.address?.schemeSpecificPart?.takeIf { it.isNotBlank() }
            ?: extras?.getString(EscapeCallManager.EXTRA_CALLER_NUMBER).orEmpty()
        val name = extras?.getString(EscapeCallManager.EXTRA_CALLER_NAME).orEmpty().ifBlank { number }
        val requestId = extras?.getString(EscapeCallManager.EXTRA_REQUEST_ID)?.takeIf { it.isNotBlank() }
        val ringTimeout = extras?.getInt(
            EscapeCallManager.EXTRA_RING_TIMEOUT_SECONDS,
            BridgeValidation.RING_TIMEOUT_SECONDS
        ) ?: BridgeValidation.RING_TIMEOUT_SECONDS

        return EscapeConnection(
            requestId = requestId,
            callerName = name,
            callerNumber = number,
            ringTimeoutSeconds = ringTimeout.coerceIn(5, 60)
        )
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
