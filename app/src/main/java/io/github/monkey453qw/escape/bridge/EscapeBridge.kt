package io.github.monkey453qw.escape.bridge

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.PhoneNumberUtils
import android.webkit.JavascriptInterface
import androidx.core.content.ContextCompat
import io.github.monkey453qw.escape.call.EscapeCallDelayService
import io.github.monkey453qw.escape.call.EscapeCallManager
import io.github.monkey453qw.escape.call.EscapeCallStateStore
import io.github.monkey453qw.escape.diagnostics.EscapeLog
import io.github.monkey453qw.escape.media.EscapeMediaManager
import io.github.monkey453qw.escape.storage.EscapeDatabase
import io.github.monkey453qw.escape.storage.EscapePreferences
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Versioned JavaScript bridge exposed to Escape's local page as `EscapeNative`.
 *
 * Security rules:
 * - Only the @JavascriptInterface methods below are reachable. There is no
 *   reflection, no generic "invoke" method and no Android API passthrough.
 * - Every argument is parsed and validated in Kotlin (BridgeValidation).
 * - The page cannot choose file paths, intents, services, components or
 *   phone accounts. Media ids, export ids and backup URIs are native-owned.
 * - Every reply is a JSON string with bridgeVersion = 2.
 *
 * Methods (version 2):
 *   getBridgeInfo, settingsLoad, settingsSave, sessionSet
 *   projectsList, projectGet, projectSave, projectDelete
 *   messageAdd, messageUpdate, messageDelete, messageReorder
 *   presetsLoad, presetsSave
 *   mediaPick, importMedia, captureMedia
 *   exportRender, exportSave, exportShare
 *   backupExport, backupImport
 *   getCallEngineStatus, openCallAccountSettings, markOnboardingDone,
 *   scheduleIncomingCall, cancelScheduledCall
 *   historyList, historyClear
 *   getStorageUsage, getDiagnostics, exportDiagnostics, clearLogs, clearTemp
 *   getPermissionStatus, appLockCheck, syncQuickTriggers, clearAllData
 */
class EscapeBridge(
    context: Context,
    private val host: EscapeHost
) {
    private val appContext = context.applicationContext
    private val callManager = EscapeCallManager(appContext)
    private val database = EscapeDatabase.getInstance(appContext)
    private val preferences = EscapePreferences(appContext)
    private val media = EscapeMediaManager(appContext)

    // ---------- App info and settings ----------

    @JavascriptInterface
    fun getBridgeInfo(): String {
        return ok()
            .put("appVersion", appVersionName())
            .put("appVersionCode", appVersionCode())
            .put("targetSdk", appContext.applicationInfo.targetSdkVersion)
            .put("architecture", Build.SUPPORTED_ABIS.firstOrNull() ?: "unknown")
            .put("developer", "Vishesh Jha")
            .put("packageName", appContext.packageName)
            .put("methods", JSONArray(PUBLIC_METHODS))
            .put("ringTimeoutSeconds", BridgeValidation.RING_TIMEOUT_SECONDS)
            .put("allowedDelays", JSONArray(BridgeValidation.ALLOWED_DELAYS.toList()))
            .toString()
    }

    @JavascriptInterface
    fun checkForUpdate(): String {
        return try {
            host.checkForUpdate()
            ok().toString()
        } catch (t: Throwable) {
            errorJson("update_failed", t.message ?: "Could not check for updates.")
        }
    }

    @JavascriptInterface
    fun downloadAndInstallUpdate(payload: String?): String {
        return try {
            val json = parseObject(payload, "invalid_payload")
            val url = json.optString("url", "")
            if (!url.startsWith("https://github.com/Monkey453qw/escape/releases/download/")) {
                throw BridgeException("invalid_url", "Update link is not valid.")
            }
            val version = json.optString("version", "").take(24)
            val fileName = json.optString("fileName", "escape-update.apk").take(80)
            host.downloadAndInstallUpdate(url, version, fileName)
            ok().toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("update_failed", t.message ?: "Could not start the update.")
        }
    }

    @JavascriptInterface
    fun settingsLoad(): String {
        return try {
            val settings = runCatching { JSONObject(preferences.settingsJson()) }.getOrElse { JSONObject() }
            ok()
                .put("settings", settings)
                .put("onboardingDone", preferences.onboardingDone())
                .put("lastProjectId", preferences.lastProjectId() ?: JSONObject.NULL)
                .put("appLocked", host.isAppLocked())
                .toString()
        } catch (t: Throwable) {
            errorJson("settings_failed", t.message ?: "Could not load settings.")
        }
    }

    @JavascriptInterface
    fun settingsSave(payload: String?): String {
        return try {
            val settings = BridgeValidation.parseSettings(payload)
            preferences.saveSettingsJson(settings.toString())
            if (settings.optBoolean("debugLog", false)) EscapeLog.add("Settings", "saved ${settings.length()} keys with debug logging on")
            host.applyLockPolicy(settings.optBoolean("appLock", false))
            host.syncQuickTriggers(settings.optBoolean("quickTriggers", true))
            ok().put("settings", settings).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("settings_failed", t.message ?: "Could not save settings.")
        }
    }

    @JavascriptInterface
    fun sessionSet(payload: String?): String {
        return try {
            val json = parseObject(payload, "invalid_session")
            val id = json.optString("projectId", "")
            if (id.isNotEmpty() && !BridgeValidation.isValidId(id)) {
                throw BridgeException("invalid_project_id", "Session project id is invalid.")
            }
            preferences.setLastProjectId(id.ifEmpty { null })
            ok().toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("session_failed", t.message ?: "Could not update the session.")
        }
    }

    // ---------- Projects and messages ----------

    @JavascriptInterface
    fun projectsList(): String {
        return try {
            val arr = JSONArray()
            for (p in database.listProjects()) arr.put(p)
            ok().put("projects", arr).toString()
        } catch (t: Throwable) {
            errorJson("projects_failed", t.message ?: "Could not load chats.")
        }
    }

    @JavascriptInterface
    fun projectGet(payload: String?): String {
        return try {
            val id = parseIdPayload(payload, "id")
            val p = database.getProject(id) ?: throw BridgeException("not_found", "Chat not found.")
            ok().put("project", p).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("project_failed", t.message ?: "Could not load the chat.")
        }
    }

    @JavascriptInterface
    fun projectSave(payload: String?): String {
        return try {
            if (payload.isNullOrBlank() || payload.length > BridgeValidation.MAX_PROJECT_JSON) {
                throw BridgeException("invalid_project", "Project payload is missing or too large.")
            }
            val obj = parseObject(payload, "invalid_project")
            val project = BridgeValidation.parseProject(obj)
            val updatedAt = database.saveProject(project)
            ok().put("id", project.getString("id")).put("updatedAt", updatedAt).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("save_failed", t.message ?: "Could not save the chat.")
        }
    }

    @JavascriptInterface
    fun projectDelete(payload: String?): String {
        return try {
            val id = parseIdPayload(payload, "id")
            val projectMedia = database.listProjectMedia(id)
            database.deleteProject(id)
            if (preferences.lastProjectId() == id) preferences.setLastProjectId(null)
            projectMedia.forEach { record ->
                database.deleteMedia(record.id)
                val fileName = record.fileName
                if (fileName.isNotBlank() && "/" !in fileName && "\\" !in fileName && ".." !in fileName) {
                    runCatching { media.mediaDir.resolve(fileName).delete() }
                }
            }
            media.mediaDir.listFiles()?.forEach { file ->
                if (database.getMedia(file.nameWithoutExtension) == null) runCatching { file.delete() }
            }
            ok().put("id", id).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("delete_failed", t.message ?: "Could not delete the chat.")
        }
    }

    @JavascriptInterface
    fun messageAdd(payload: String?): String {
        return messageOp("add", payload) { projectId, message, position ->
            database.addMessage(projectId, message, position)
        }
    }

    @JavascriptInterface
    fun messageUpdate(payload: String?): String {
        return messageOp("update", payload) { projectId, message, _ ->
            database.updateMessage(projectId, message)
        }
    }

    @JavascriptInterface
    fun messageDelete(payload: String?): String {
        return try {
            val json = parseObject(payload, "invalid_message")
            val projectId = validProjectId(json.optString("projectId", ""))
            val messageId = json.optString("messageId", "")
            if (!BridgeValidation.isValidId(messageId)) throw BridgeException("invalid_message_id", "Message id is invalid.")
            val updatedAt = database.deleteMessage(projectId, messageId)
            ok().put("updatedAt", updatedAt).put("project", database.getProject(projectId) ?: JSONObject.NULL).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("message_failed", t.message ?: "Could not delete the message.")
        }
    }

    @JavascriptInterface
    fun messageReorder(payload: String?): String {
        return try {
            val json = parseObject(payload, "invalid_message")
            val projectId = validProjectId(json.optString("projectId", ""))
            val ids = json.optJSONArray("orderedIds") ?: throw BridgeException("invalid_order", "Message order is missing.")
            if (ids.length() > BridgeValidation.MAX_MESSAGES) throw BridgeException("invalid_order", "Message order is too long.")
            val ordered = ArrayList<String>()
            for (i in 0 until ids.length()) {
                val id = ids.optString(i, "")
                if (!BridgeValidation.isValidId(id)) throw BridgeException("invalid_order", "Message order is invalid.")
                ordered.add(id)
            }
            val updatedAt = database.reorderMessages(projectId, ordered)
            ok().put("updatedAt", updatedAt).put("project", database.getProject(projectId) ?: JSONObject.NULL).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("message_failed", t.message ?: "Could not reorder messages.")
        }
    }

    private fun messageOp(op: String, payload: String?, action: (String, JSONObject, Int) -> Long): String {
        return try {
            val json = parseObject(payload, "invalid_message")
            val projectId = validProjectId(json.optString("projectId", ""))
            val msg = json.optJSONObject("message") ?: throw BridgeException("invalid_message", "Message is missing.")
            val validated = validateMessage(projectId, msg)
            val position = json.optInt("position", -1)
            val updatedAt = action(projectId, validated, position)
            ok().put("updatedAt", updatedAt).put("message", validated)
                .put("project", database.getProject(projectId) ?: JSONObject.NULL).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("message_failed", t.message ?: "Could not change the message.")
        }
    }

    private fun validateMessage(projectId: String, msg: JSONObject): JSONObject {
        val wrapper = JSONObject()
            .put("id", "msgcheck")
            .put("title", "check")
            .put("skin", "whatsapp")
            .put("messages", JSONArray().put(msg))
        val parsed = BridgeValidation.parseProject(wrapper)
        return parsed.getJSONArray("messages").getJSONObject(0)
    }

    // ---------- Presets, history ----------

    @JavascriptInterface
    fun presetsLoad(): String {
        return try {
            ok().put("presets", database.listPresets()).toString()
        } catch (t: Throwable) {
            errorJson("presets_failed", t.message ?: "Could not load call presets.")
        }
    }

    @JavascriptInterface
    fun presetsSave(payload: String?): String {
        return try {
            val arr = BridgeValidation.parsePresets(payload)
            database.savePresets(arr)
            ok().put("presets", arr).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("presets_failed", t.message ?: "Could not save call presets.")
        }
    }

    @JavascriptInterface
    fun historyList(): String {
        return try {
            ok().put("history", database.listHistory()).toString()
        } catch (t: Throwable) {
            errorJson("history_failed", t.message ?: "Could not load trigger history.")
        }
    }

    @JavascriptInterface
    fun historyClear(): String {
        return try {
            database.clearHistory()
            ok().toString()
        } catch (t: Throwable) {
            errorJson("history_failed", t.message ?: "Could not clear trigger history.")
        }
    }

    // ---------- Media ----------

    @JavascriptInterface
    fun mediaPick(payload: String?): String {
        return try {
            val req = BridgeValidation.parseMediaRequest(payload)
            if (req.source != "gallery") throw BridgeException("invalid_media_source", "Use captureMedia for the camera.")
            host.launchMediaPicker(req.source, req.purpose)
            ok().put("started", true).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("media_failed", t.message ?: "Could not open the image picker.")
        }
    }

    @JavascriptInterface
    fun importMedia(payload: String?): String = mediaPick(payload)

    @JavascriptInterface
    fun captureMedia(payload: String?): String {
        return try {
            val json = parseObject(payload, "invalid_media")
            val purpose = json.optString("purpose", "message_image")
            if (!BridgeValidation.ALLOWED_MEDIA_PURPOSES.contains(purpose)) {
                throw BridgeException("invalid_media_purpose", "Media purpose is not allowed.")
            }
            host.launchMediaPicker("camera", purpose)
            ok().put("started", true).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("media_failed", t.message ?: "Could not open the camera.")
        }
    }

    // ---------- Export ----------

    @JavascriptInterface
    fun exportRender(payload: String?): String {
        return try {
            val spec = BridgeValidation.parseExportPayload(payload)
            val record = host.captureExport(spec)
            ok().put("export", record).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("export_failed", t.message ?: "Could not render the export.")
        }
    }

    @JavascriptInterface
    fun exportSave(payload: String?): String {
        return try {
            val exportId = BridgeValidation.parseExportFile(payload)
            val uri = host.saveExportToGallery(exportId)
            ok().put("saved", true).put("uri", uri).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("save_failed", t.message ?: "Could not save the image.")
        }
    }

    @JavascriptInterface
    fun exportShare(payload: String?): String {
        return try {
            val exportId = BridgeValidation.parseExportFile(payload)
            if (!host.shareExport(exportId)) throw BridgeException("share_failed", "No app can receive the image.")
            ok().put("shared", true).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("share_failed", t.message ?: "Could not share the image.")
        }
    }

    // ---------- Backup ----------

    @JavascriptInterface
    fun backupExport(): String {
        return try {
            host.launchBackupExport()
            ok().put("started", true).toString()
        } catch (t: Throwable) {
            errorJson("backup_failed", t.message ?: "Could not start the backup export.")
        }
    }

    @JavascriptInterface
    fun backupImport(): String {
        return try {
            host.launchBackupImport()
            ok().put("started", true).toString()
        } catch (t: Throwable) {
            errorJson("backup_failed", t.message ?: "Could not start the backup import.")
        }
    }

    // ---------- Calls and triggers ----------

    @JavascriptInterface
    fun getCallEngineStatus(): String {
        return try {
            callManager.registerOrUpdateAccount()
            val registered = callManager.isAccountRegistered()
            val enabledState = callManager.accountEnabledState()
            ok()
                .put("accountLabel", EscapeCallManager.ACCOUNT_LABEL)
                .put("accountRegistered", registered)
                .put("accountEnabled", enabledState == "enabled")
                .put("accountStatus", enabledState)
                .put("ringTimeoutSeconds", BridgeValidation.RING_TIMEOUT_SECONDS)
                .put("allowedDelays", JSONArray(BridgeValidation.ALLOWED_DELAYS.toList()))
                .put("onboardingDone", preferences.onboardingDone())
                .put("call", EscapeCallStateStore.stateJson())
                .toString()
        } catch (t: Throwable) {
            errorJson("status_failed", t.message ?: "Could not read the call engine status.")
        }
    }

    @JavascriptInterface
    fun openCallAccountSettings(): String {
        return try {
            callManager.registerOrUpdateAccount()
            host.openCallAccountSettings()
            ok().put("accountRegistered", callManager.isAccountRegistered()).toString()
        } catch (t: Throwable) {
            errorJson("settings_failed", t.message ?: "Could not open phone settings.")
        }
    }

    @JavascriptInterface
    fun markOnboardingDone(): String {
        return try {
            preferences.setOnboardingDone(true)
            ok().toString()
        } catch (t: Throwable) {
            errorJson("onboarding_failed", t.message ?: "Could not save onboarding state.")
        }
    }

    @JavascriptInterface
    fun scheduleIncomingCall(payload: String?): String {
        var historySource = "app"
        var historyName = ""
        var historyNumber = ""
        var historyDelay = 0
        return try {
            val req = BridgeValidation.parseCallPayload(payload)
            historySource = req.source
            historyName = req.callerName
            historyNumber = req.callerNumber
            historyDelay = req.delaySeconds
            val settings = runCatching { JSONObject(preferences.settingsJson()) }.getOrElse { JSONObject() }
            if (!settings.optBoolean("callEngine", true)) {
                throw BridgeException("call_engine_disabled", "The call engine is off in Settings.")
            }
            val sourceAllowed = when (req.source) {
                "tasker" -> settings.optBoolean("tasker", false)
                "macrodroid" -> settings.optBoolean("macrodroid", false)
                "adb" -> settings.optBoolean("adb", true)
                "intent" -> settings.optBoolean("intents", true)
                "shortcut", "tile" -> settings.optBoolean("quickTriggers", true)
                else -> true
            }
            if (!sourceAllowed) {
                throw BridgeException("trigger_disabled", "This trigger source is off in Settings.")
            }
            if (runCatching { PhoneNumberUtils.isEmergencyNumber(req.callerNumber) }.getOrDefault(false)) {
                throw BridgeException("emergency_number", "Emergency numbers cannot be used for a simulated call.")
            }
            if (!EscapeCallStateStore.beginSchedule(
                    req.requestId, req.callerName, req.callerNumber, req.delaySeconds, req.callerPhoto
                )
            ) {
                throw BridgeException("busy", "A call is already scheduled or active. Wait or cancel it first.")
            }
            try {
                host.requestNotificationPermission()
                EscapeCallDelayService.start(
                    context = appContext,
                    requestId = req.requestId,
                    callerName = req.callerName,
                    callerNumber = req.callerNumber,
                    delaySeconds = req.delaySeconds,
                    callerPhoto = req.callerPhoto,
                    vibrate = req.vibrate,
                    ringtone = req.ringtone,
                    loopRingtone = req.loopRingtone,
                    ringVolume = req.ringVolume,
                    respectVolume = req.respectVolume,
                    autoEnd = req.autoEnd,
                    autoEndSeconds = req.autoEndSeconds
                )
            } catch (t: Throwable) {
                EscapeCallStateStore.clearScheduled(req.requestId)
                EscapeCallStateStore.emit(
                    "countdownCancelled", requestId = req.requestId,
                    error = "service_start_failed", message = t.message
                )
                throw BridgeException(
                    "service_start_failed",
                    t.message ?: "Android did not allow the countdown service to start."
                )
            }
            database.addHistory(req.source, req.callerName, req.callerNumber, req.delaySeconds, "scheduled", "request ${req.requestId}")
            EscapeLog.add("Call", "scheduled ${req.source} in ${req.delaySeconds}s")
            ok()
                .put("requestId", req.requestId)
                .put("callerName", req.callerName)
                .put("callerNumber", req.callerNumber)
                .put("delaySeconds", req.delaySeconds)
                .put("ringTimeoutSeconds", req.ringTimeoutSeconds)
                .toString()
        } catch (e: BridgeException) {
            if (historyName.isNotEmpty()) {
                database.addHistory(historySource, historyName, historyNumber, historyDelay, "denied", e.code)
            }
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
                ?: return ok().put("cancelled", false).put("reason", "nothing_scheduled").toString()
            if (current != requestId) {
                return errorJson("request_mismatch", "That countdown is not the active one.")
            }
            val cancelled = EscapeCallStateStore.cancelScheduled(requestId, "cancelled_by_user")
            EscapeCallDelayService.cancel(appContext, requestId)
            ok().put("cancelled", cancelled).put("requestId", requestId).toString()
        } catch (t: Throwable) {
            errorJson("cancel_failed", t.message ?: "Could not cancel the call.")
        }
    }

    // ---------- Storage, diagnostics, lock, quick triggers ----------

    @JavascriptInterface
    fun getStorageUsage(): String {
        return try {
            val dbBytes = appContext.getDatabasePath(EscapeDatabase.DB_NAME).let { if (it.exists()) it.length() else 0L }
            val mediaBytes = media.totalBytes()
            val cacheBytes = dirBytes(appContext.cacheDir)
            val reportBytes = dirBytes(File(appContext.filesDir, "reports"))
            val mediaCount = database.listMedia().size
            ok()
                .put("databaseBytes", dbBytes)
                .put("mediaBytes", mediaBytes)
                .put("cacheBytes", cacheBytes)
                .put("reportBytes", reportBytes)
                .put("totalBytes", dbBytes + mediaBytes + cacheBytes + reportBytes)
                .put("projects", database.listProjects().size)
                .put("presets", database.listPresets().length())
                .put("mediaFiles", mediaCount)
                .toString()
        } catch (t: Throwable) {
            errorJson("storage_failed", t.message ?: "Could not read storage usage.")
        }
    }

    @JavascriptInterface
    fun getDiagnostics(): String {
        return try {
            val diag = buildDiagnostics()
            ok().put("report", diag.toString()).toString()
        } catch (t: Throwable) {
            errorJson("diagnostics_failed", t.message ?: "Could not create the diagnostic report.")
        }
    }

    @JavascriptInterface
    fun exportDiagnostics(): String {
        return try {
            val report = buildDiagnostics()
            val dir = File(appContext.filesDir, "reports").apply { mkdirs() }
            val file = File(dir, "escape-diagnostics-${System.currentTimeMillis()}.txt")
            file.writeText(report.toString(2))
            if (!host.shareFile(file.absolutePath, "text/plain", "Escape diagnostic report")) {
                throw BridgeException("share_failed", "No app can receive the diagnostic report.")
            }
            ok().put("fileName", file.name).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("diagnostics_failed", t.message ?: "Could not export the diagnostic report.")
        }
    }

    @JavascriptInterface
    fun clearLogs(): String {
        EscapeLog.clear()
        return ok().toString()
    }

    @JavascriptInterface
    fun clearTemp(): String {
        return try {
            val freed = host.clearTemporaryFiles() + dirBytes(File(appContext.cacheDir, "camera")).let { bytes ->
                File(appContext.cacheDir, "camera").listFiles()?.forEach { it.delete() }
                bytes
            }
            ok().put("freedBytes", freed).toString()
        } catch (t: Throwable) {
            errorJson("clear_failed", t.message ?: "Could not clear temporary files.")
        }
    }

    @JavascriptInterface
    fun getPermissionStatus(): String {
        return try {
            val notif = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
                ContextCompat.checkSelfPermission(appContext, android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
            val pm = appContext.packageManager
            val biometricHw = pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT) ||
                pm.hasSystemFeature(PackageManager.FEATURE_FACE) ||
                pm.hasSystemFeature("android.hardware.iris")
            val keyguard = appContext.getSystemService(android.app.KeyguardManager::class.java)
            ok()
                .put("notifications", notif)
                .put("notificationsRequired", Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU)
                .put("biometricHardware", biometricHw)
                .put("deviceSecure", keyguard?.isDeviceSecure == true)
                .put("callingAccount", callManager.accountEnabledState())
                .put("accountLabel", EscapeCallManager.ACCOUNT_LABEL)
                .put("internet", false)
                .put("contacts", false)
                .put("callLog", false)
                .put("microphone", false)
                .put("defaultDialer", false)
                .toString()
        } catch (t: Throwable) {
            errorJson("permissions_failed", t.message ?: "Could not read permission status.")
        }
    }

    @JavascriptInterface
    fun appLockCheck(): String {
        return try {
            val settings = runCatching { JSONObject(preferences.settingsJson()) }.getOrElse { JSONObject() }
            ok()
                .put("appLock", settings.optBoolean("appLock", false))
                .put("locked", host.isAppLocked())
                .toString()
        } catch (t: Throwable) {
            errorJson("lock_failed", t.message ?: "Could not read app lock state.")
        }
    }

    @JavascriptInterface
    fun syncQuickTriggers(enabled: Boolean): String {
        return try {
            host.syncQuickTriggers(enabled)
            ok().put("enabled", enabled).toString()
        } catch (t: Throwable) {
            errorJson("trigger_failed", t.message ?: "Could not update quick triggers.")
        }
    }

    @JavascriptInterface
    fun clearAllData(payload: String?): String {
        return try {
            val json = if (payload.isNullOrBlank()) JSONObject() else parseObject(payload, "invalid_payload")
            val resetSettings = json.optBoolean("resetSettings", true)
            database.clearProjects()
            database.clearPresets()
            database.clearHistory()
            database.clearMedia()
            media.clearAllFiles()
            host.clearTemporaryFiles()
            File(appContext.filesDir, "reports").listFiles()?.forEach { it.delete() }
            preferences.setLastProjectId(null)
            if (resetSettings) {
                preferences.clearSettings()
                host.applyLockPolicy(false)
                host.syncQuickTriggers(false)
            }
            EscapeLog.clear()
            ok().put("cleared", true).toString()
        } catch (e: BridgeException) {
            errorJson(e.code, e.message)
        } catch (t: Throwable) {
            errorJson("clear_failed", t.message ?: "Could not clear local data.")
        }
    }

    // ---------- Helpers ----------

    private fun buildDiagnostics(): JSONObject {
        val storage = JSONObject()
            .put("database", appContext.getDatabasePath(EscapeDatabase.DB_NAME).let { if (it.exists()) it.length() else 0L })
            .put("media", media.totalBytes())
            .put("cache", dirBytes(appContext.cacheDir))
        return JSONObject()
            .put("app", "Escape ${appVersionName()} (${appVersionCode()})")
            .put("generatedAt", System.currentTimeMillis())
            .put("androidSdk", Build.VERSION.SDK_INT)
            .put("device", "${Build.MANUFACTURER} ${Build.MODEL}")
            .put("bridgeVersion", BridgeValidation.BRIDGE_VERSION)
            .put("accountRegistered", callManager.isAccountRegistered())
            .put("accountEnabled", callManager.accountEnabledState())
            .put("callPhase", EscapeCallStateStore.phase)
            .put("scheduledRequestId", EscapeCallStateStore.scheduledRequestId ?: JSONObject.NULL)
            .put("ringTimeoutSeconds", BridgeValidation.RING_TIMEOUT_SECONDS)
            .put("projects", database.listProjects().size)
            .put("presets", database.listPresets().length())
            .put("mediaFiles", database.listMedia().size)
            .put("storage", storage)
            .put("logs", JSONArray(EscapeLog.recent()))
    }

    private fun appVersionName(): String {
        return runCatching {
            @Suppress("DEPRECATION")
            appContext.packageManager.getPackageInfo(appContext.packageName, 0).versionName ?: "1.0"
        }.getOrDefault("1.0")
    }

    private fun appVersionCode(): Long {
        return runCatching {
            @Suppress("DEPRECATION")
            val info = appContext.packageManager.getPackageInfo(appContext.packageName, 0)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else info.versionCode.toLong()
        }.getOrDefault(0L)
    }

    private fun dirBytes(dir: File?): Long {
        if (dir == null || !dir.exists()) return 0L
        var total = 0L
        dir.walkTopDown().forEach { if (it.isFile) total += it.length() }
        return total
    }

    private fun parseObject(payload: String?, code: String): JSONObject {
        if (payload.isNullOrBlank() || payload.length > BridgeValidation.MAX_PROJECT_JSON) {
            throw BridgeException(code, "Payload is missing or too large.")
        }
        return try { JSONObject(payload) } catch (e: Exception) { throw BridgeException(code, "Payload is not valid JSON.") }
    }

    private fun parseIdPayload(payload: String?, key: String): String {
        val json = parseObject(payload, "invalid_payload")
        val id = json.optString(key, "")
        if (!BridgeValidation.isValidId(id)) throw BridgeException("invalid_id", "Id is invalid.")
        return id
    }

    private fun validProjectId(raw: String): String {
        if (!BridgeValidation.isValidId(raw)) throw BridgeException("invalid_project_id", "Project id is invalid.")
        return raw
    }

    private fun ok(): JSONObject = JSONObject().put("ok", true).put("bridgeVersion", BridgeValidation.BRIDGE_VERSION)

    private fun errorJson(code: String, message: String?): String {
        return JSONObject()
            .put("ok", false)
            .put("bridgeVersion", BridgeValidation.BRIDGE_VERSION)
            .put("error", code)
            .put("message", message ?: code)
            .toString()
    }

    companion object {
        val PUBLIC_METHODS: List<String> = listOf(
            "getBridgeInfo", "settingsLoad", "settingsSave", "sessionSet",
            "projectsList", "projectGet", "projectSave", "projectDelete",
            "messageAdd", "messageUpdate", "messageDelete", "messageReorder",
            "presetsLoad", "presetsSave", "mediaPick", "importMedia", "captureMedia",
            "exportRender", "exportSave", "exportShare", "backupExport", "backupImport",
            "getCallEngineStatus", "openCallAccountSettings", "markOnboardingDone",
            "scheduleIncomingCall", "cancelScheduledCall", "historyList", "historyClear",
            "getStorageUsage", "getDiagnostics", "exportDiagnostics", "clearLogs", "clearTemp",
            "getPermissionStatus", "appLockCheck", "syncQuickTriggers", "clearAllData",
            "checkForUpdate", "downloadAndInstallUpdate"
        )
    }
}
