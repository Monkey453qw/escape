package io.github.monkey453qw.escape.call

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.telecom.PhoneAccount
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import android.util.Log
import io.github.monkey453qw.escape.bridge.BridgeValidation

/**
 * Registers Escape's Telecom phone account and triggers incoming calls.
 *
 * Adapted from DDOneApps/Phony (TelecomHelper.kt), GPLv3.
 * Modifications: Escape package, account id and label, fixed 30 second ring
 * timeout supplied by native code, failure reporting through EscapeCallStateStore.
 */
class EscapeCallManager(context: Context) {

    private val appContext: Context = context.applicationContext

    private val telecomManager: TelecomManager?
        get() = appContext.getSystemService(TelecomManager::class.java)

    fun accountHandle(): PhoneAccountHandle {
        return PhoneAccountHandle(
            ComponentName(appContext, EscapeConnectionService::class.java),
            ACCOUNT_ID
        )
    }

    /** Registers or updates the "Escape calls" account. Safe to call often. */
    fun registerOrUpdateAccount(): Boolean {
        val telecom = telecomManager ?: return false
        return runCatching {
            val account = PhoneAccount.Builder(accountHandle(), ACCOUNT_LABEL)
                .setCapabilities(PhoneAccount.CAPABILITY_CALL_PROVIDER)
                .addSupportedUriScheme(PhoneAccount.SCHEME_TEL)
                .setShortDescription(SHORT_DESCRIPTION)
                .build()
            telecom.registerPhoneAccount(account)
            true
        }.getOrElse {
            Log.w(TAG, "Phone account registration failed", it)
            false
        }
    }

    fun isAccountRegistered(): Boolean {
        return runCatching { telecomManager?.getPhoneAccount(accountHandle()) != null }
            .getOrDefault(false)
    }

    fun isAccountEnabled(): Boolean {
        return runCatching { telecomManager?.getPhoneAccount(accountHandle())?.isEnabled == true }
            .getOrDefault(false)
    }

    /**
     * Opens Android's calling-account settings. Escape must not be the default
     * dialer, so the user only needs to enable the "Escape calls" account.
     */
    fun openAccountSettings(): Boolean {
        val accounts = Intent(TelecomManager.ACTION_CHANGE_PHONE_ACCOUNTS)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (tryStart(accounts)) return true
        val fallback = Intent(Settings.ACTION_WIRELESS_SETTINGS)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return tryStart(fallback)
    }

    private fun tryStart(intent: Intent): Boolean {
        return runCatching {
            appContext.startActivity(intent)
            true
        }.getOrElse {
            Log.w(TAG, "Could not start ${intent.action}", it)
            false
        }
    }

    /**
     * Asks Telecom to show an incoming call from Escape's account.
     * Returns true when Telecom accepted the request.
     */
    fun triggerIncomingCall(
        requestId: String?,
        callerName: String,
        callerNumber: String,
        ringTimeoutSeconds: Int = BridgeValidation.RING_TIMEOUT_SECONDS
    ): Boolean {
        val telecom = telecomManager
        if (telecom == null) {
            EscapeCallStateStore.callFailed(
                requestId, callerName, callerNumber,
                "telecom_unavailable", "The Android Telecom service is not available."
            )
            return false
        }
        registerOrUpdateAccount()
        if (!isAccountEnabled()) {
            EscapeCallStateStore.callFailed(
                requestId, callerName, callerNumber,
                "account_disabled", "Enable the Escape calls account in phone settings."
            )
            return false
        }
        return try {
            val incomingExtras = Bundle().apply {
                putString(EXTRA_CALLER_NAME, callerName)
                putString(EXTRA_CALLER_NUMBER, callerNumber)
                putString(EXTRA_REQUEST_ID, requestId.orEmpty())
                putInt(EXTRA_RING_TIMEOUT_SECONDS, ringTimeoutSeconds)
            }
            val extras = Bundle().apply {
                putParcelable(
                    TelecomManager.EXTRA_INCOMING_CALL_ADDRESS,
                    Uri.fromParts(PhoneAccount.SCHEME_TEL, callerNumber, null)
                )
                putBundle(TelecomManager.EXTRA_INCOMING_CALL_EXTRAS, incomingExtras)
            }
            telecom.addNewIncomingCall(accountHandle(), extras)
            EscapeCallStateStore.emit("incomingCallRequested", requestId = requestId)
            true
        } catch (t: Throwable) {
            Log.w(TAG, "addNewIncomingCall failed", t)
            EscapeCallStateStore.callFailed(
                requestId, callerName, callerNumber,
                "incoming_call_failed", t.message ?: "Android rejected the incoming call request."
            )
            false
        }
    }

    companion object {
        const val ACCOUNT_ID = "escape_calls"
        const val ACCOUNT_LABEL = "Escape calls"
        const val SHORT_DESCRIPTION = "Simulated calls from Escape"

        const val EXTRA_CALLER_NAME = "io.github.monkey453qw.escape.extra.CALLER_NAME"
        const val EXTRA_CALLER_NUMBER = "io.github.monkey453qw.escape.extra.CALLER_NUMBER"
        const val EXTRA_REQUEST_ID = "io.github.monkey453qw.escape.extra.REQUEST_ID"
        const val EXTRA_RING_TIMEOUT_SECONDS = "io.github.monkey453qw.escape.extra.RING_TIMEOUT_SECONDS"

        private const val TAG = "EscapeCallManager"
    }
}
