package io.github.monkey453qw.escape.bridge

import org.json.JSONObject

/**
 * Native actions that need an Activity, the WebView or a system picker.
 * MainActivity implements this interface; EscapeBridge never reaches Android
 * UI or intents directly.
 */
interface EscapeHost {
    fun openCallAccountSettings()
    fun requestNotificationPermission()
    fun launchMediaPicker(source: String, purpose: String)
    fun launchBackupExport()
    fun launchBackupImport()

    /** Captures the WebView on the main thread and returns export metadata. */
    fun captureExport(spec: BridgeValidation.ExportSpec): JSONObject

    /** Saves a cached export to Pictures/Escape and returns its URI string. */
    fun saveExportToGallery(exportId: String): String

    fun shareExport(exportId: String): Boolean
    fun shareFile(path: String, mime: String, title: String): Boolean
    fun clearTemporaryFiles(): Long
    fun syncQuickTriggers(enabled: Boolean)
    fun applyLockPolicy(appLock: Boolean)
    fun isAppLocked(): Boolean
    fun checkForUpdate()
    fun downloadAndInstallUpdate(url: String, version: String, fileName: String)
}
