package io.github.monkey453qw.escape.call

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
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
 * timeout supplied by native code, JSON-free failure reporting.
 */
class EscapeCallManager(private val context: Context) {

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
            prefs().edit().putBoolean(KEY_REGISTERED, true).apply()
            true
        }.getOrElse {
            Log.w(TAG, "Phone account registration failed", it)
            false
        }
    }

    private fun prefs() = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    /**
     * getPhoneAccount() is protected by READ_PHONE_NUMBERS on targetSdk 31+,
     * so it returns null (or throws) when Escape has no phone permission.
     * Null here means "could not read", never "disabled".
     */
    private fun readAccount(): PhoneAccount? {
        return try {
            telecomManager?.getPhoneAccount(accountHandle())
        } catch (e: SecurityException) {
            null
        } catch (t: Throwable) {
            null
        }
    }

    fun isAccountRegistered(): Boolean {
        if (readAccount() != null) return true
        val telecom = telecomManager ?: return false
        if (Build.VERSION.SDK_INT >= 35) {
            val listed = runCatching {
                telecom.registeredPhoneAccounts.any { it.accountHandle == accountHandle() }
            }.getOrNull()
            if (listed != null) return listed
        }
        return prefs().getBoolean(KEY_REGISTERED, false)
    }

    /** Returns "enabled", "disabled" or "unknown" when Android hides the state. */
    fun accountEnabledState(): String {
        val account = readAccount()
        if (account != null) return if (account.isEnabled) "enabled" else "disabled"
        val telecom = telecomManager ?: return "unknown"
        if (Build.VERSION.SDK_INT >= 35) {
            val listed = runCatching {
                telecom.registeredPhoneAccounts.firstOrNull { it.accountHandle == accountHandle() }
            }.getOrNull()
            if (listed != null && listed.isEnabled) return "enabled"
        }
        val phase = EscapeCallStateStore.phase
        if (phase == EscapeCallStateStore.PHASE_SCHEDULED ||
            phase == EscapeCallStateStore.PHASE_RINGING ||
            phase == EscapeCallStateStore.PHASE_ANSWERED
        ) return "enabled"
        if (!isAccountRegistered()) return "disabled"
        return probeAccountEnabled(telecom)
    }

    /**
     * addNewIncomingCall() throws when the account is disabled. Probe with a
     * marked request that EscapeConnectionService cancels at once, so the
     * state is readable without phone permissions and without ringing.
     */
    private fun probeAccountEnabled(telecom: TelecomManager): String {
        return try {
            val incomingExtras = Bundle().apply {
                putBoolean(EXTRA_ACCOUNT_PROBE, true)
            }
            val extras = Bundle().apply {
                putParcelable(
                    TelecomManager.EXTRA_INCOMING_CALL_ADDRESS,
                    Uri.fromParts(PhoneAccount.SCHEME_TEL, "000", null)
                )
                putBundle(TelecomManager.EXTRA_INCOMING_CALL_EXTRAS, incomingExtras)
            }
            try {
                telecom.addNewIncomingCall(accountHandle(), extras)
            } catch (first: SecurityException) {
                val (code, _) = classifySecurityException(first)
                if (code != "account_not_registered") throw first
                registerOrUpdateAccount()
                telecom.addNewIncomingCall(accountHandle(), extras)
            }
            "enabled"
        } catch (s: SecurityException) {
            val message = s.message.orEmpty()
            when {
                message.contains("not enabled for this user", ignoreCase = true) -> "disabled"
                message.contains("not registered for this user", ignoreCase = true) -> "disabled"
                else -> "unknown"
            }
        } catch (t: Throwable) {
            val message = t.message.orEmpty()
            if (message.contains("not enabled for this user", ignoreCase = true)) "disabled" else "unknown"
        }
    }

    private fun classifySecurityException(error: SecurityException): Pair<String, String> {
        val message = error.message.orEmpty()
        return when {
            message.contains("not enabled for this user", ignoreCase = true) ->
                "account_disabled" to "Enable the Escape calls account in phone settings first."
            message.contains("not registered for this user", ignoreCase = true) ->
                "account_not_registered" to "Escape calls account is not registered yet. Try again."
            else -> "telecom_security_error" to (error.message ?: "Android blocked the call request.")
        }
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
        ringTimeoutSeconds: Int = BridgeValidation.RING_TIMEOUT_SECONDS,
        callerPhoto: String = "",
        vibrate: Boolean = true,
        ringtone: String = "System default",
        loopRingtone: Boolean = true,
        ringVolume: Int = 80,
        respectVolume: Boolean = true,
        autoEnd: Boolean = false,
        autoEndSeconds: Int = 60
    ): Boolean {
        val telecom = telecomManager
        if (telecom == null) {
            EscapeCallStateStore.callFailed(
                requestId, callerName, callerNumber,
                "telecom_unavailable", "The Android Telecom service is not available."
            )
            return false
        }
        if (!registerOrUpdateAccount()) {
            EscapeCallStateStore.callFailed(
                requestId, callerName, callerNumber,
                "account_registration_failed", "Could not register the Escape calls account."
            )
            return false
        }
        // Do not pre-check the account state here. getPhoneAccount() is
        // protected by READ_PHONE_NUMBERS on targetSdk 31+, so it cannot be
        // used without phone permission. Let addNewIncomingCall() decide.
        return try {
            val incomingExtras = Bundle().apply {
                putString(EXTRA_CALLER_NAME, callerName)
                putString(EXTRA_CALLER_NUMBER, callerNumber)
                putString(EXTRA_REQUEST_ID, requestId.orEmpty())
                putInt(EXTRA_RING_TIMEOUT_SECONDS, ringTimeoutSeconds)
                putString(EXTRA_CALLER_PHOTO, callerPhoto)
                putBoolean(EXTRA_VIBRATE, vibrate)
                putString(EXTRA_RINGTONE, ringtone)
                putBoolean(EXTRA_LOOP_RINGTONE, loopRingtone)
                putInt(EXTRA_RING_VOLUME, ringVolume)
                putBoolean(EXTRA_RESPECT_VOLUME, respectVolume)
                putBoolean(EXTRA_AUTO_END, autoEnd)
                putInt(EXTRA_AUTO_END_SECONDS, autoEndSeconds)
            }
            val extras = Bundle().apply {
                putParcelable(
                    TelecomManager.EXTRA_INCOMING_CALL_ADDRESS,
                    Uri.fromParts(PhoneAccount.SCHEME_TEL, callerNumber, null)
                )
                putBundle(TelecomManager.EXTRA_INCOMING_CALL_EXTRAS, incomingExtras)
            }
            try {
                telecom.addNewIncomingCall(accountHandle(), extras)
            } catch (first: SecurityException) {
                val (code, _) = classifySecurityException(first)
                if (code != "account_not_registered") throw first
                // Registration may have been cleared; register again and retry once.
                registerOrUpdateAccount()
                telecom.addNewIncomingCall(accountHandle(), extras)
            }
            EscapeCallStateStore.emit("incomingCallRequested", requestId = requestId)
            true
        } catch (s: SecurityException) {
            Log.w(TAG, "addNewIncomingCall rejected", s)
            val (code, message) = classifySecurityException(s)
            EscapeCallStateStore.callFailed(requestId, callerName, callerNumber, code, message)
            false
        } catch (t: Throwable) {
            Log.w(TAG, "addNewIncomingCall failed", t)
            val text = t.message ?: "Android rejected the incoming call request."
            val code = if (text.contains("not enabled for this user", ignoreCase = true)) "account_disabled" else "incoming_call_failed"
            val message = if (code == "account_disabled") "Enable the Escape calls account in phone settings first." else text
            EscapeCallStateStore.callFailed(requestId, callerName, callerNumber, code, message)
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
        const val EXTRA_CALLER_PHOTO = "io.github.monkey453qw.escape.extra.CALLER_PHOTO"
        const val EXTRA_VIBRATE = "io.github.monkey453qw.escape.extra.VIBRATE"
        const val EXTRA_RINGTONE = "io.github.monkey453qw.escape.extra.RINGTONE"
        const val EXTRA_LOOP_RINGTONE = "io.github.monkey453qw.escape.extra.LOOP_RINGTONE"
        const val EXTRA_RING_VOLUME = "io.github.monkey453qw.escape.extra.RING_VOLUME"
        const val EXTRA_RESPECT_VOLUME = "io.github.monkey453qw.escape.extra.RESPECT_VOLUME"
        const val EXTRA_AUTO_END = "io.github.monkey453qw.escape.extra.AUTO_END"
        const val EXTRA_AUTO_END_SECONDS = "io.github.monkey453qw.escape.extra.AUTO_END_SECONDS"
        const val EXTRA_ACCOUNT_PROBE = "io.github.monkey453qw.escape.extra.ACCOUNT_PROBE"

        private const val TAG = "EscapeCallManager"
        private const val PREFS_NAME = "escape_call_state"
        private const val KEY_REGISTERED = "account_registered"
    }
}
