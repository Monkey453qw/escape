package io.github.monkey453qw.escape.bridge

import android.content.Context
import android.telephony.PhoneNumberUtils
import android.webkit.JavascriptInterface
import io.github.monkey453qw.escape.call.EscapeCallDelayService
import io.github.monkey453qw.escape.call.EscapeCallManager
import io.github.monkey453qw.escape.call.EscapeCallStateStore
import io.github.monkey453qw.escape.storage.EscapeDatabase
import io.github.monkey453qw.escape.storage.EscapePreferences
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject

/**
 * Versioned JavaScript bridge exposed to Escape's local page as `EscapeNative`.
 *
 * Security rules:
 * - Only the methods below are exposed. The page cannot reach Android APIs.
 * - Every argument is parsed and validated in Kotlin.
 * - The page cannot choose intents, services, components or phone accounts.
 * - Every reply is a JSON string with `bridgeVersion` so the page can check it.
 *
 * Bridge methods (version 1):
 *   getCallEngineStatus()
 *   openCallAccountSettings()
 *   scheduleIncomingCall(payload)
 *   cancelScheduledCall(requestId)
 *   saveTestDocument(payload)      (Milestone 1 storage test)
 *   loadTestDocument()             (Milestone 1 storage test)
 */
class EscapeBridge(
    context: Context,
    private val onOpenAccountSettings: () -> Unit,
    private val onRequestNotificationPermission: () -> Unit
) {

    private val appContext = context.applicationContext
    private val callManager = EscapeCallManager(appContext)
    private val database = EscapeDatabase(appContext)
    private val preferences = EscapePreferences(appContext)

    @JavascriptInterface
    fun getCallEngineStatus(): String {
        return try {
            callManager.registerOrUpdateAccount()
            val registered = callManager.isAccountRegistered()
            val enabled = callManager.isAccountEnabled()
            baseOk()
                .put("accountLabel", EscapeCallManager.ACCOUNT_LABEL)
                .put("accountRegistered", registered)
                .put("accountEnabled", enabled)
                .put("ringTimeoutSeconds", BridgeValidation.RING_TIMEOUT_SECONDS)
                .put("allowedDelays", JSONArray(BridgeValidation.ALLOWED_DELAYS.toList()))
                .put("call", EscapeCallStateStore.stateJson())
                .toString()
        } catch (t: Throwable) {
            errorJson("status_failed", t.message ?: "Could not read the call engine status.")
        }
    }

    @JavascriptInterface
    fun openCallAccountSettings(): String {
        return try {
            // Make sure the account is registered so it appears in the list.
            callManager.registerOrUpdateAccount()
            onOpenAccountSettings()
            baseOk().put("accountRegistered", callManager.isAccountRegistered()).toString()
        } catch (t: Throwable) {
            errorJson("settings_failed", t.message ?: "Could not open phone settings.")
        }
    }

    @JavascriptInterface
    fun scheduleIncomingCall(payload: String?): String {
        return try {
            val request = parseCallRequest(payload)

            if (!callManager.isAccountEnabled()) {
                EscapeCallStateStore.emit(
                    "accountDisabled", requestId = request.requestId,
                    error = "account_disabled",
                    message = "Enable the Escape calls account in phone settings first."
                )
                return errorJson(
                    "account_disabled",
                    "Enable the Escape calls account in phone settings first."
                )
            }

            if (!EscapeCallStateStore.beginSchedule(
                    request.requestId, request.callerName, request.callerNumber, request.delaySeconds
                )
            ) {
                return errorJson("busy", "A call is already scheduled or active. Wait or cancel it first.")
            }

            try {
                onRequestNotificationPermission()
                EscapeCallDelayService.start(
                    context = appContext,
                    requestId = request.requestId,
                    callerName = request.callerName,
                    callerNumber = request.callerNumber,
                    delaySeconds = request.delaySeconds
                )
            } catch (t: Throwable) {
                EscapeCallStateStore.clearScheduled(request.requestId)
                EscapeCallStateStore.emit(
                    "countdownCancelled", requestId = request.requestId,
                    error = "service_start_failed", message = t.message
                )
                return errorJson(
                    "service_start_failed",
                    t.message ?: "Android did not allow the countdown service to start."
                )
            }

            baseOk()
                .put("requestId", request.requestId)
                .put("callerName", request.callerName)
                .put("callerNumber", request.callerNumber)
                .put("delaySeconds", request.delaySeconds)
                .put("ringTimeoutSeconds", request.ringTimeoutSeconds)
                .toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message ?: "Invalid request.")
        } catch (t: Throwable) {
            errorJson("schedule_failed", t.message ?: "Could not schedule the call.")
        }
    }

    @JavascriptInterface
    fun cancelScheduledCall(requestId: String?): String {
        return try {
            if (!BridgeValidation.isValidRequestId(requestId)) {
                return errorJson("invalid_request_id", "Request id is missing or has an invalid format.")
            }
            val current = EscapeCallStateStore.scheduledRequestId
                ?: return baseOk().put("cancelled", false).put("reason", "nothing_scheduled").toString()
            if (current != requestId) {
                return errorJson("request_mismatch", "That countdown is not the active one.")
            }
            // Clear state first so the countdown can never trigger a call.
            val cancelled = EscapeCallStateStore.cancelScheduled(requestId, "cancelled_by_user")
            EscapeCallDelayService.cancel(appContext, requestId)
            baseOk().put("cancelled", cancelled).put("requestId", requestId).toString()
        } catch (t: Throwable) {
            errorJson("cancel_failed", t.message ?: "Could not cancel the call.")
        }
    }

    @JavascriptInterface
    fun saveTestDocument(payload: String?): String {
        return try {
            val document = parseDocumentRequest(payload)
            val savedAt = database.saveTestDocument(document.title, document.body)
            runBlocking { preferences.recordSave(savedAt, document.title) }
            val prefs = runBlocking { preferences.snapshot() }
            baseOk()
                .put("savedAt", savedAt)
                .put("saveCount", prefs.saveCount)
                .put("document", documentJson(document.title, document.body, savedAt))
                .toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message ?: "Invalid document.")
        } catch (t: Throwable) {
            errorJson("save_failed", t.message ?: "Could not save the test document.")
        }
    }

    @JavascriptInterface
    fun loadTestDocument(): String {
        return try {
            val saved = database.loadTestDocument()
            val prefs = runBlocking { preferences.snapshot() }
            val json = baseOk()
                .put("storage", "sqlite+datastore")
                .put("saveCount", prefs.saveCount)
                .put("lastSavedTitle", prefs.lastSavedTitle)
            if (saved == null) {
                json.put("document", JSONObject.NULL)
            } else {
                json.put("document", documentJson(saved.title, saved.body, saved.updatedAt))
            }
            json.toString()
        } catch (t: Throwable) {
            errorJson("load_failed", t.message ?: "Could not load the test document.")
        }
    }

    private fun parseCallRequest(payload: String?): CallRequest {
        if (payload.isNullOrBlank() || payload.length > MAX_PAYLOAD_CHARS) {
            throw BridgeException("invalid_payload", "Call payload is missing or too large.")
        }
        val json = try {
            JSONObject(payload)
        } catch (e: Exception) {
            throw BridgeException("invalid_payload", "Call payload is not valid JSON.")
        }
        val requestId = json.optString("requestId", "")
        if (!BridgeValidation.isValidRequestId(requestId)) {
            throw BridgeException("invalid_request_id", "Request id is missing or has an invalid format.")
        }
        val callerName = BridgeValidation.normalizeCallerName(json.optString("callerName", ""))
            ?: throw BridgeException(
                "invalid_caller_name",
                "Caller name must be 1 to ${BridgeValidation.MAX_CALLER_NAME} characters."
            )
        val rawNumber = if (json.isNull("callerNumber")) "" else json.optString("callerNumber", "")
        val callerNumber = BridgeValidation.normalizeCallerNumber(rawNumber)
            ?: throw BridgeException(
                "invalid_caller_number",
                "Caller number must be 2 to 19 digits. A leading + is allowed."
            )
        if (runCatching { PhoneNumberUtils.isEmergencyNumber(callerNumber) }.getOrDefault(false)) {
            throw BridgeException("emergency_number", "Emergency numbers cannot be used for a simulated call.")
        }
        if (!json.has("delaySeconds")) {
            throw BridgeException("invalid_delay", "Delay must be 5, 10 or 20 seconds.")
        }
        val delaySeconds = json.optInt("delaySeconds", -1)
        if (!BridgeValidation.isValidDelay(delaySeconds)) {
            throw BridgeException("invalid_delay", "Delay must be 5, 10 or 20 seconds.")
        }
        // ringTimeoutSeconds from the page is ignored on purpose. Kotlin owns it.
        return CallRequest(
            requestId = requestId,
            callerName = callerName,
            callerNumber = callerNumber,
            delaySeconds = delaySeconds
        )
    }

    private fun parseDocumentRequest(payload: String?): DocumentRequest {
        if (payload.isNullOrBlank() || payload.length > MAX_PAYLOAD_CHARS) {
            throw BridgeException("invalid_payload", "Document payload is missing or too large.")
        }
        val json = try {
            JSONObject(payload)
        } catch (e: Exception) {
            throw BridgeException("invalid_payload", "Document payload is not valid JSON.")
        }
        val title = BridgeValidation.normalizeDocumentTitle(json.optString("title", ""))
            ?: throw BridgeException(
                "invalid_title",
                "Title must be 1 to ${BridgeValidation.MAX_DOCUMENT_TITLE} characters."
            )
        val rawBody = if (json.isNull("body")) "" else json.optString("body", "")
        val body = BridgeValidation.normalizeDocumentBody(rawBody)
            ?: throw BridgeException(
                "invalid_body",
                "Text must be 1 to ${BridgeValidation.MAX_DOCUMENT_BODY} characters."
            )
        return DocumentRequest(title = title, body = body)
    }

    private fun documentJson(title: String, body: String, updatedAt: Long): JSONObject {
        return JSONObject()
            .put("title", title)
            .put("body", body)
            .put("updatedAt", updatedAt)
    }

    private fun baseOk(): JSONObject {
        return JSONObject()
            .put("ok", true)
            .put("bridgeVersion", BridgeValidation.BRIDGE_VERSION)
    }

    private fun errorJson(code: String, message: String?): String {
        return JSONObject()
            .put("ok", false)
            .put("bridgeVersion", BridgeValidation.BRIDGE_VERSION)
            .put("error", code)
            .put("message", message ?: code)
            .toString()
    }

    companion object {
        private const val MAX_PAYLOAD_CHARS = 12_000
    }
}
