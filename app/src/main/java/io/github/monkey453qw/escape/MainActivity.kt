package io.github.monkey453qw.escape

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.KeyguardManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.Color
import android.graphics.drawable.Icon
import android.hardware.biometrics.BiometricPrompt
import android.net.Uri
import android.os.Build
import android.os.Looper
import android.os.Bundle
import android.os.CancellationSignal
import android.provider.MediaStore
import android.provider.Settings
import android.telecom.TelecomManager
import android.view.Gravity
import android.view.WindowInsets
import android.view.WindowManager
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import io.github.monkey453qw.escape.backup.EscapeBackupManager
import io.github.monkey453qw.escape.bridge.BridgeException
import io.github.monkey453qw.escape.bridge.BridgeValidation
import io.github.monkey453qw.escape.bridge.EscapeBridge
import io.github.monkey453qw.escape.bridge.EscapeHost
import io.github.monkey453qw.escape.call.EscapeCallManager
import io.github.monkey453qw.escape.call.EscapeCallStateStore
import io.github.monkey453qw.escape.diagnostics.EscapeLog
import io.github.monkey453qw.escape.export.EscapeExportManager
import io.github.monkey453qw.escape.media.EscapeMediaManager
import io.github.monkey453qw.escape.storage.EscapeDatabase
import io.github.monkey453qw.escape.storage.EscapePreferences
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Native shell. Hosts the offline WebView, owns the version-2 JS bridge and
 * implements every Android side effect: storage, media, export capture,
 * sharing, backup pickers, app lock, shortcuts and call triggers.
 *
 * The WebView loads only local assets from file:///android_asset/www/.
 * Network loads, external navigation and file access from scripts are blocked.
 */
class MainActivity : Activity(), EscapeHost {

    private lateinit var webView: WebView
    private lateinit var bridge: EscapeBridge
    private lateinit var lockOverlay: LinearLayout
    private val callManager: EscapeCallManager by lazy { EscapeCallManager(this) }
    private val database: EscapeDatabase by lazy { EscapeDatabase.getInstance(this) }
    private val preferences: EscapePreferences by lazy { EscapePreferences(this) }
    private val mediaManager: EscapeMediaManager by lazy { EscapeMediaManager(this) }
    private val exportManager: EscapeExportManager by lazy { EscapeExportManager(this) }
    private val backupManager: EscapeBackupManager by lazy { EscapeBackupManager(this) }
    private var pendingUpdateInstall: File? = null
    private var updateCheckThread: Thread? = null
    private var updateDownloadThread: Thread? = null

    private val backInvokedCallback = OnBackInvokedCallback {
        handleBackPressed()
    }

    private var askedNotificationThisProcess = false
    private var pageReady = false
    private var pendingEvent: String? = null

    // App lock and privacy policy.
    private var settingAppLock = false
    private var settingLockBackground = true
    private var settingNeutralPreview = true
    @Volatile
    private var appLocked = false
    private var authInProgress = false
    private var suppressNextStopLock = false

    // Media picker state.
    private var pendingMediaPurpose: String? = null
    private var pendingCameraFile: File? = null
    private var pendingCameraUri: Uri? = null

    private val callStateListener: (String) -> Unit = { eventJson ->
        runOnUiThread {
            if (eventJson.contains("\"type\":\"callRinging\"")) {
                // The system dialer now owns the incoming call; release our alerts.
            }
            dispatchEventToPage(eventJson)
        }
    }

    private val biometricCallback = object : BiometricPrompt.AuthenticationCallback() {
        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
            authInProgress = false
            unlockNow()
        }

        override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
            authInProgress = false
            // Biometric error, cancel or "Use screen lock": try the device PIN/pattern/password.
            fallbackToDeviceCredential()
        }

        override fun onAuthenticationFailed() {
            // Keep the prompt open; Android shows its own retry message.
        }
    }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        EscapeLog.add("App", "onCreate")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                backInvokedCallback
            )
        }

        callManager.registerOrUpdateAccount()
        reloadLockSettings()
        appLocked = settingAppLock

        val canvas = Color.parseColor("#0B1725")
        window.statusBarColor = canvas
        window.navigationBarColor = canvas

        val container = FrameLayout(this).apply { setBackgroundColor(canvas) }

        webView = WebView(this).apply {
            setBackgroundColor(canvas)
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = true
                allowContentAccess = false
                @Suppress("DEPRECATION")
                allowFileAccessFromFileURLs = false
                @Suppress("DEPRECATION")
                allowUniversalAccessFromFileURLs = false
                blockNetworkLoads = true
                setSupportMultipleWindows(false)
                javaScriptCanOpenWindowsAutomatically = false
                mediaPlaybackRequiresUserGesture = true
                cacheMode = WebSettings.LOAD_NO_CACHE
            }
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    return !isAssetUrl(request?.url?.toString())
                }

                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                ): WebResourceResponse? {
                    val url = request?.url?.toString() ?: ""
                    if (url.startsWith(MEDIA_URL_PREFIX)) {
                        return serveMedia(url)
                    }
                    if (!isAssetUrl(url)) {
                        return WebResourceResponse(
                            "text/plain", "utf-8", ByteArrayInputStream(ByteArray(0))
                        )
                    }
                    return super.shouldInterceptRequest(view, request)
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    pageReady = true
                    pendingEvent?.let { event ->
                        pendingEvent = null
                        dispatchEventToPage(event)
                    }
                    view?.evaluateJavascript(
                        "window.EscapeUI && window.EscapeUI.onEngineStatusChanged && window.EscapeUI.onEngineStatusChanged();",
                        null
                    )
                }
            }
            setOnApplyWindowInsetsListener { view, insets ->
                // Use layout margins, not padding, so the WebView itself is
                // exactly the content viewport. Export draws this view and
                // therefore never includes the Android status/navigation bars.
                val lp = view.layoutParams as FrameLayout.LayoutParams
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    val bars = insets.getInsets(
                        WindowInsets.Type.systemBars() or WindowInsets.Type.ime()
                    )
                    lp.setMargins(bars.left, bars.top, bars.right, bars.bottom)
                } else {
                    @Suppress("DEPRECATION")
                    lp.setMargins(
                        insets.systemWindowInsetLeft,
                        insets.systemWindowInsetTop,
                        insets.systemWindowInsetRight,
                        insets.systemWindowInsetBottom
                    )
                }
                view.layoutParams = lp
                insets
            }
        }

        bridge = EscapeBridge(applicationContext, this)
        webView.addJavascriptInterface(bridge, "EscapeNative")

        container.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        lockOverlay = buildLockOverlay()
        lockOverlay.visibility = if (appLocked) android.view.View.VISIBLE else android.view.View.GONE
        container.addView(
            lockOverlay,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        setContentView(container)

        if (appLocked) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            lockOverlay.post { requestAuthentication() }
        }

        // Read a trigger intent that started the app (shortcut, tile, ADB, Tasker).
        handleTriggerIntent(intent)

        if (savedInstanceState == null) {
            webView.loadUrl(START_URL)
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleTriggerIntent(intent)
    }

    override fun onStart() {
        super.onStart()
        EscapeCallStateStore.addListener(callStateListener)
    }

    override fun onStop() {
        EscapeCallStateStore.removeListener(callStateListener)
        if (settingAppLock && settingLockBackground && !suppressNextStopLock) appLocked = true
        super.onStop()
    }

    override fun onPause() {
        // Neutral recent-app preview: hide the app content in the app switcher.
        if (settingAppLock || settingNeutralPreview) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        suppressNextStopLock = false
        reloadLockSettings()
        callManager.registerOrUpdateAccount()
        if (settingAppLock && appLocked) {
            showLockOverlay(true)
            lockOverlay.post { if (appLocked && !authInProgress) requestAuthentication() }
        } else {
            showLockOverlay(false)
            clearSecureFlagIfAllowed()
        }
        maybeInstallPendingUpdate()
        webView.post {
            webView.evaluateJavascript(
                "window.EscapeUI && window.EscapeUI.onEngineStatusChanged && window.EscapeUI.onEngineStatusChanged();",
                null
            )
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            onBackInvokedDispatcher.unregisterOnBackInvokedCallback(backInvokedCallback)
        }
        EscapeCallStateStore.removeListener(callStateListener)
        if (::webView.isInitialized) {
            webView.removeJavascriptInterface("EscapeNative")
            webView.stopLoading()
            webView.destroy()
        }
        super.onDestroy()
    }

    private fun handleBackPressed() {
        if (appLocked) return
        if (!::webView.isInitialized) {
            finish()
            return
        }
        webView.evaluateJavascript(
            "(function(){try{return !!(window.EscapeBack&&window.EscapeBack());}catch(e){return false;}})()"
        ) { value ->
            if (value != "true") finish()
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        handleBackPressed()
    }

    // ---------- EscapeHost: calls, permissions, pickers ----------

    override fun openCallAccountSettings() {
        runOnUiThread { callManager.openAccountSettings() }
    }

    override fun requestNotificationPermission() {
        ensureNotificationPermission()
    }

    override fun launchMediaPicker(source: String, purpose: String) {
        runOnUiThread {
            if (pendingMediaPurpose != null) {
                dispatchEventToPage(
                    JSONObject().put("type", "mediaPickFailed").put("ok", false)
                        .put("error", "busy").put("message", "An image picker is already open.")
                        .put("purpose", purpose).toString()
                )
                return@runOnUiThread
            }
            pendingMediaPurpose = purpose
            try {
                if (source == "camera") {
                    val dir = File(cacheDir, "camera").apply { mkdirs() }
                    val file = File(dir, "capture-${System.currentTimeMillis()}.jpg")
                    val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
                    pendingCameraFile = file
                    pendingCameraUri = uri
                    val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                        putExtra(MediaStore.EXTRA_OUTPUT, uri)
                        addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    if (intent.resolveActivity(packageManager) == null) {
                        clearPendingMedia()
                        throw BridgeException("no_camera", "No camera app is available on this phone.")
                    }
                    @Suppress("DEPRECATION")
                    run {
                        suppressNextStopLock = true
                        try {
                            startActivityForResult(intent, REQUEST_MEDIA_CAMERA)
                        } catch (t: Throwable) {
                            suppressNextStopLock = false
                            throw t
                        }
                    }
                } else {
                    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "image/*"
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    @Suppress("DEPRECATION")
                    run {
                        suppressNextStopLock = true
                        try {
                            startActivityForResult(intent, REQUEST_MEDIA_GALLERY)
                        } catch (t: Throwable) {
                            suppressNextStopLock = false
                            throw t
                        }
                    }
                }
            } catch (t: Throwable) {
                val error = if (t is BridgeException) t.code else "media_pick_failed"
                val message = t.message ?: "Could not open the image picker."
                clearPendingMedia()
                dispatchEventToPage(
                    JSONObject().put("type", "mediaPickFailed").put("ok", false)
                        .put("error", error).put("message", message).put("purpose", purpose).toString()
                )
            }
        }
    }

    override fun launchBackupExport() {
        runOnUiThread {
            val stamp = SimpleDateFormat("yyyyMMdd-HHmm", Locale.US).format(Date())
            val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "application/zip"
                putExtra(Intent.EXTRA_TITLE, "escape-backup-$stamp.zip")
            }
            @Suppress("DEPRECATION")
            run {
                suppressNextStopLock = true
                try {
                    startActivityForResult(intent, REQUEST_BACKUP_EXPORT)
                } catch (t: Throwable) {
                    suppressNextStopLock = false
                    throw t
                }
            }
        }
    }

    override fun launchBackupImport() {
        runOnUiThread {
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "application/zip"
                putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/zip", "application/octet-stream"))
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            @Suppress("DEPRECATION")
            run {
                suppressNextStopLock = true
                try {
                    startActivityForResult(intent, REQUEST_BACKUP_IMPORT)
                } catch (t: Throwable) {
                    suppressNextStopLock = false
                    throw t
                }
            }
        }
    }

    override fun captureExport(spec: BridgeValidation.ExportSpec): JSONObject {
        val latch = CountDownLatch(1)
        var record: JSONObject? = null
        var failure: Throwable? = null
        runOnUiThread {
            try {
                val captured = exportManager.capture(webView, spec)
                record = exportManager.toJson(captured)
                EscapeLog.add("Export", "captured ${captured.width}x${captured.height} ${captured.format}")
            } catch (t: Throwable) {
                failure = t
            } finally {
                latch.countDown()
            }
        }
        if (!latch.await(15, TimeUnit.SECONDS)) {
            throw BridgeException("export_timeout", "The image render timed out.")
        }
        failure?.let { throw it }
        return record ?: throw BridgeException("export_failed", "Could not render the image.")
    }

    override fun saveExportToGallery(exportId: String): String {
        val record = exportManager.record(exportId)
            ?: throw BridgeException("export_missing", "The rendered image is no longer available. Render it again.")
        val settings = currentSettings()
        val notifications = settings.optBoolean("notifications", true)
        return try {
            val uri = mediaManager.saveExportToGallery(record.file, record.fileName, record.mime)
            if (notifications && settings.optBoolean("notifExportOk", true)) {
                postStatusNotification(201, "Export ready", "The image was saved to Pictures/Escape.")
            }
            uri.toString()
        } catch (t: Throwable) {
            if (notifications && settings.optBoolean("notifExportFail", true)) {
                postStatusNotification(201, "Export failed", "The image could not be saved.")
            }
            throw t
        }
    }

    private fun currentSettings(): JSONObject =
        runCatching { JSONObject(preferences.settingsJson()) }.getOrElse { JSONObject() }

    private fun postStatusNotification(id: Int, title: String, text: String) {
        val settings = currentSettings()
        if (!settings.optBoolean("notifications", true)) return
        val manager = getSystemService(NotificationManager::class.java) ?: return
        runCatching {
            val channel = NotificationChannel(
                "escape_status", "App alerts", NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = "Export and automation alerts"
                if (settings.optBoolean("notifSound", false)) {
                    setSound(android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION), null)
                }
                enableVibration(settings.optBoolean("notifVibrate", false))
                if (settings.optBoolean("hideNotif", true)) setShowBadge(false)
            }
            manager.createNotificationChannel(channel)
            val builder = NotificationCompat.Builder(this, "escape_status")
                .setSmallIcon(R.drawable.ic_stat_call)
                .setContentTitle(title)
                .setContentText(text)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            if (!settings.optBoolean("notifSound", false) && !settings.optBoolean("notifVibrate", false)) {
                builder.setSilent(true)
            }
            if (settings.optBoolean("notifVibrate", false)) builder.setDefaults(NotificationCompat.DEFAULT_VIBRATE)
            manager.notify(id, builder.build())
        }
    }

    override fun shareExport(exportId: String): Boolean {
        val record = exportManager.record(exportId) ?: return false
        return shareLocalFile(record.file, record.mime, "Share image")
    }

    override fun shareFile(path: String, mime: String, title: String): Boolean {
        val file = File(path).canonicalFile
        val allowedRoots = listOf(
            File(cacheDir, "exports").canonicalFile,
            File(cacheDir, "camera").canonicalFile,
            File(filesDir, "reports").canonicalFile,
            File(filesDir, "media").canonicalFile
        )
        if (allowedRoots.none { file.path.startsWith(it.path) } || !file.isFile) return false
        return shareLocalFile(file, mime, title)
    }

    private fun shareLocalFile(file: File, mime: String, title: String): Boolean {
        return runCatching {
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
            val send = Intent(Intent.ACTION_SEND).apply {
                type = mime
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            suppressNextStopLock = true
            try {
                startActivity(Intent.createChooser(send, title))
            } catch (t: Throwable) {
                suppressNextStopLock = false
                throw t
            }
            true
        }.getOrElse {
            EscapeLog.add("Share", "failed: ${it.message}")
            false
        }
    }

    override fun clearTemporaryFiles(): Long {
        var freed = exportManager.clearTemp()
        File(cacheDir, "camera").listFiles()?.forEach {
            val len = it.length()
            if (it.delete()) freed += len
        }
        return freed
    }

    override fun checkForUpdate() {
        updateCheckThread?.interrupt()
        updateCheckThread = Thread {
            var conn: HttpURLConnection? = null
            try {
                val c = (URL("https://api.github.com/repos/Monkey453qw/escape/releases/latest").openConnection() as HttpURLConnection).apply {
                    connectTimeout = 10000
                    readTimeout = 10000
                    setRequestProperty("Accept", "application/vnd.github+json")
                    setRequestProperty("User-Agent", "Escape/${appVersionName()}")
                }
                conn = c
                val code = c.responseCode
                if (code !in 200..299) throw IOException("Update server returned $code.")
                val body = c.inputStream.bufferedReader().use { it.readText() }
                val json = JSONObject(body)
                val tag = json.optString("tag_name", "").trim()
                val latest = tag.removePrefix("v").removePrefix("V")
                val releaseName = json.optString("name", "Escape $latest")
                val notes = json.optString("body", "")
                val releaseUrl = json.optString("html_url", "https://github.com/Monkey453qw/escape/releases/latest")
                var assetUrl = ""
                var assetName = ""
                var assetSize = 0L
                val assets = json.optJSONArray("assets")
                if (assets != null) {
                    for (i in 0 until assets.length()) {
                        val a = assets.optJSONObject(i) ?: continue
                        val n = a.optString("name", "")
                        if (!n.endsWith(".apk", true) || n.contains("debug", true)) continue
                        assetName = n
                        assetUrl = a.optString("browser_download_url", "")
                        assetSize = a.optLong("size", 0L)
                        if (n.contains("arm64-v8a", true)) break
                    }
                }
                if (latest.isBlank() || assetUrl.isBlank()) throw IOException("No installable update was found.")
                val current = appVersionName()
                dispatchEventToPage(
                    JSONObject().put("type", "updateCheckResult").put("ok", true)
                        .put("currentVersion", current)
                        .put("currentBuild", appVersionCode())
                        .put("latestVersion", latest)
                        .put("releaseName", releaseName)
                        .put("notes", notes.take(1200))
                        .put("releaseUrl", releaseUrl)
                        .put("assetUrl", assetUrl)
                        .put("assetName", assetName)
                        .put("assetSize", assetSize)
                        .put("hasUpdate", compareVersions(latest, current) > 0)
                        .toString()
                )
            } catch (t: Throwable) {
                dispatchEventToPage(
                    JSONObject().put("type", "updateCheckResult").put("ok", false)
                        .put("message", t.message ?: "Could not check for updates.").toString()
                )
            } finally {
                conn?.disconnect()
            }
        }.apply { start() }
    }

    override fun downloadAndInstallUpdate(url: String, version: String, fileName: String) {
        updateDownloadThread?.interrupt()
        updateDownloadThread = Thread {
            var conn: HttpURLConnection? = null
            try {
                val dir = File(cacheDir, "updates").apply { mkdirs() }
                val tmp = File(dir, "escape-update.apk.part")
                val outFile = File(dir, "escape-update.apk")
                val c = (URL(url).openConnection() as HttpURLConnection).apply {
                    instanceFollowRedirects = true
                    connectTimeout = 15000
                    readTimeout = 30000
                    setRequestProperty("User-Agent", "Escape/${appVersionName()}")
                }
                conn = c
                val code = c.responseCode
                if (code !in 200..299) throw IOException("Update server returned $code.")
                val total = c.contentLengthLong.takeIf { it > 0 } ?: 0L
                if (total > 120L * 1024L * 1024L) throw IOException("Update file is too large.")
                var downloaded = 0L
                var lastEmit = 0L
                c.inputStream.use { input ->
                    tmp.outputStream().use { output ->
                        val buf = ByteArray(16 * 1024)
                        while (true) {
                            val n = input.read(buf)
                            if (n < 0) break
                            output.write(buf, 0, n)
                            downloaded += n
                            if (downloaded - lastEmit > 262144L || downloaded == total) {
                                lastEmit = downloaded
                                val pct = if (total > 0) (downloaded * 100L / total).toInt() else -1
                                dispatchEventToPage(
                                    JSONObject().put("type", "updateDownloadProgress").put("ok", true)
                                        .put("downloaded", downloaded).put("total", total).put("percent", pct).toString()
                                )
                            }
                        }
                    }
                }
                if (tmp.length() < 1024L) throw IOException("Update download was empty.")
                if (outFile.exists()) outFile.delete()
                if (!tmp.renameTo(outFile)) {
                    tmp.copyTo(outFile, overwrite = true)
                    tmp.delete()
                }
                runOnUiThread {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
                        pendingUpdateInstall = outFile
                        dispatchEventToPage(
                            JSONObject().put("type", "updateInstallNeedsPermission").put("ok", false)
                                .put("message", "Allow Escape to install updates, then return to finish.").toString()
                        )
                        try {
                            startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
                        } catch (t: Throwable) {
                            pendingUpdateInstall = null
                            dispatchEventToPage(
                                JSONObject().put("type", "updateInstallFailed").put("ok", false)
                                    .put("message", t.message ?: "Could not open install settings.").toString()
                            )
                        }
                    } else {
                        pendingUpdateInstall = null
                        installUpdateApk(outFile)
                    }
                }
            } catch (t: Throwable) {
                dispatchEventToPage(
                    JSONObject().put("type", "updateInstallFailed").put("ok", false)
                        .put("message", t.message ?: "Could not download the update.").toString()
                )
            } finally {
                conn?.disconnect()
            }
        }.apply { start() }
    }

    private fun maybeInstallPendingUpdate() {
        val file = pendingUpdateInstall ?: return
        if (appLocked || !file.isFile) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) return
        pendingUpdateInstall = null
        installUpdateApk(file)
    }

    private fun installUpdateApk(file: File) {
        try {
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            dispatchEventToPage(JSONObject().put("type", "updateInstallStarted").put("ok", true).toString())
            startActivity(intent)
        } catch (t: Throwable) {
            dispatchEventToPage(
                JSONObject().put("type", "updateInstallFailed").put("ok", false)
                    .put("message", t.message ?: "Could not open the installer.").toString()
            )
        }
    }

    private fun appVersionName(): String {
        return runCatching {
            @Suppress("DEPRECATION")
            packageManager.getPackageInfo(packageName, 0).versionName ?: "2.0"
        }.getOrDefault("2.0")
    }

    private fun appVersionCode(): Long {
        return runCatching {
            @Suppress("DEPRECATION")
            val info = packageManager.getPackageInfo(packageName, 0)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else info.versionCode.toLong()
        }.getOrDefault(0L)
    }

    private fun compareVersions(a: String, b: String): Int {
        val pa = a.split(".", "-").map { part -> part.takeWhile { it.isDigit() }.toIntOrNull() ?: 0 }
        val pb = b.split(".", "-").map { part -> part.takeWhile { it.isDigit() }.toIntOrNull() ?: 0 }
        val n = maxOf(pa.size, pb.size, 1)
        for (i in 0 until n) {
            val x = pa.getOrElse(i) { 0 }
            val y = pb.getOrElse(i) { 0 }
            if (x != y) return x.compareTo(y)
        }
        return 0
    }

    override fun syncQuickTriggers(enabled: Boolean) {
        runCatching {
            val manager = getSystemService(ShortcutManager::class.java) ?: return
            if (enabled) {
                val intent = Intent(this, MainActivity::class.java).apply {
                    action = ACTION_TRIGGER_FAKE_CALL
                    putExtra(EXTRA_TRIGGER_SOURCE, "shortcut")
                }
                val shortcut = ShortcutInfo.Builder(this, SHORTCUT_ID)
                    .setShortLabel("Fake call")
                    .setLongLabel("Start an Escape fake call")
                    .setIcon(Icon.createWithResource(this, R.mipmap.ic_launcher))
                    .setIntent(intent)
                    .build()
                manager.dynamicShortcuts = listOf(shortcut)
            } else {
                manager.removeDynamicShortcuts(listOf(SHORTCUT_ID))
            }
        }.onFailure { EscapeLog.add("Shortcut", "sync failed: ${it.message}") }
    }

    override fun applyLockPolicy(appLock: Boolean) {
        val wasLockedSetting = settingAppLock
        reloadLockSettings()
        if (!appLock) {
            appLocked = false
            runOnUiThread {
                showLockOverlay(false)
                clearSecureFlagIfAllowed()
            }
        } else if (!wasLockedSetting && appLock) {
            // Turning app lock on asks for the device credential right away.
            appLocked = true
            runOnUiThread {
                window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                showLockOverlay(true)
                if (!authInProgress) requestAuthentication()
            }
        }
        if (!appLock) applyNeutralPreview()
    }

    override fun isAppLocked(): Boolean = appLocked

    // ---------- Activity results ----------

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        when (requestCode) {
            REQUEST_MEDIA_GALLERY, REQUEST_MEDIA_CAMERA -> handleMediaResult(requestCode, resultCode, data)
            REQUEST_BACKUP_EXPORT -> {
                val uri = data?.data
                if (resultCode != RESULT_OK || uri == null) {
                    dispatchBackupEvent("backupExportFailed", "cancelled", "Backup export was cancelled.")
                } else {
                    Thread {
                        try {
                            val result = backupManager.exportTo(uri)
                            dispatchBackupEvent("backupExported", null, null, result)
                        } catch (t: Throwable) {
                            dispatchBackupEvent("backupExportFailed", "backup_failed", t.message ?: "Could not export the backup.")
                        }
                    }.start()
                }
            }
            REQUEST_BACKUP_IMPORT -> {
                val uri = data?.data
                if (resultCode != RESULT_OK || uri == null) {
                    dispatchBackupEvent("backupImportFailed", "cancelled", "Backup import was cancelled.")
                } else {
                    Thread {
                        try {
                            val result = backupManager.importFrom(uri)
                            dispatchBackupEvent("backupImported", null, null, result)
                        } catch (t: Throwable) {
                            val code = if (t is BridgeException) t.code else "backup_failed"
                            dispatchBackupEvent("backupImportFailed", code, t.message ?: "Could not import the backup.")
                        }
                    }.start()
                }
            }
            REQUEST_UNLOCK -> {
                if (resultCode == RESULT_OK) unlockNow() else showLockOverlay(true)
            }
        }
    }

    private fun handleMediaResult(requestCode: Int, resultCode: Int, data: Intent?) {
        val purpose = pendingMediaPurpose ?: "message_image"
        val galleryUri = if (requestCode == REQUEST_MEDIA_GALLERY) data?.data else null
        val cameraFile = if (requestCode == REQUEST_MEDIA_CAMERA) pendingCameraFile else null
        clearPendingMedia()
        if (resultCode != RESULT_OK || (galleryUri == null && cameraFile == null) ||
            (cameraFile != null && (!cameraFile.isFile || cameraFile.length() == 0L))
        ) {
            dispatchEventToPage(
                JSONObject().put("type", "mediaPickFailed").put("ok", false)
                    .put("error", "cancelled").put("message", "No image selected.")
                    .put("purpose", purpose).toString()
            )
            return
        }
        Thread {
            try {
                val stored = if (galleryUri != null) mediaManager.storeFromUri(galleryUri) else mediaManager.storeFromFile(cameraFile!!)
                stored.put("type", "mediaPicked").put("ok", true).put("purpose", purpose)
                dispatchEventToPage(stored.toString())
            } catch (t: Throwable) {
                val code = if (t is BridgeException) t.code else "media_failed"
                dispatchEventToPage(
                    JSONObject().put("type", "mediaPickFailed").put("ok", false)
                        .put("error", code).put("message", t.message ?: "Could not import the image.")
                        .put("purpose", purpose).toString()
                )
            } finally {
                cameraFile?.let { runCatching { it.delete() } }
            }
        }.start()
    }

    private fun clearPendingMedia() {
        pendingMediaPurpose = null
        pendingCameraFile = null
        pendingCameraUri = null
    }

    // ---------- Trigger intents (shortcut, tile, Tasker, MacroDroid, ADB) ----------

    private fun handleTriggerIntent(intent: Intent?) {
        if (intent?.action != ACTION_TRIGGER_FAKE_CALL) return
        val settings = runCatching { JSONObject(preferences.settingsJson()) }.getOrElse { JSONObject() }
        val rawSource = intent.getStringExtra(EXTRA_TRIGGER_SOURCE)?.lowercase(Locale.US) ?: "intent"
        val source = if (BridgeValidation.ALLOWED_TRIGGER_SOURCES.contains(rawSource)) rawSource else "intent"
        var name = runCatching {
            BridgeValidation.normalizeCallerName(intent.getStringExtra(EXTRA_TRIGGER_NAME))
        }.getOrNull() ?: runCatching {
            BridgeValidation.normalizeCallerName(settings.optString("defaultCaller", ""))
        }.getOrNull() ?: "Unknown caller"
        val rawNumber = intent.getStringExtra(EXTRA_TRIGGER_NUMBER)?.trim().orEmpty()
        val number = if (rawNumber.isEmpty()) BridgeValidation.DEFAULT_CALLER_NUMBER else {
            BridgeValidation.normalizeCallerNumber(rawNumber) ?: BridgeValidation.DEFAULT_CALLER_NUMBER
        }
        val defaultDelay = Regex("(\\d{1,2})").find(settings.optString("defaultDelay", "10 sec"))?.groupValues?.get(1)?.toIntOrNull()
        val delayRaw = intent.getIntExtra(EXTRA_TRIGGER_DELAY, -1)
        val delay = if (BridgeValidation.isValidDelay(delayRaw)) delayRaw
        else if (defaultDelay != null && BridgeValidation.isValidDelay(defaultDelay)) defaultDelay else 10

        val enabled = settings.optBoolean("callEngine", true) && when (source) {
            "tasker" -> settings.optBoolean("tasker", false)
            "macrodroid" -> settings.optBoolean("macrodroid", false)
            "adb" -> settings.optBoolean("adb", true)
            "intent" -> settings.optBoolean("intents", true)
            "shortcut", "tile" -> settings.optBoolean("quickTriggers", true)
            else -> true
        }
        if (!enabled) {
            database.addHistory(source, name, number, delay, "denied", "source_disabled")
            queueOrDispatch(
                JSONObject().put("type", "triggerDenied").put("ok", false)
                    .put("source", source).put("message", "This trigger source is off in Settings.").toString()
            )
            return
        }
        if ((source == "shortcut" || source == "tile") && settings.optString("quickAction", "Call") == "Chat") {
            database.addHistory(source, name, number, delay, "opened_chat", "quick_action_chat")
            queueOrDispatch(JSONObject().put("type", "openChatPicker").put("ok", true).toString())
            return
        }
        if (settings.optBoolean("notifications", true) && settings.optBoolean("notifAuto", true) && settings.optBoolean("notifCallStatus", true)) {
            val show = !settings.optBoolean("hideNotif", true)
            postStatusNotification(
                202,
                if (show) "Fake call scheduled" else "Escape automation",
                if (show) "$name will ring in $delay seconds." else "A trigger was accepted."
            )
        }
        val confirm = settings.optBoolean("triggerConfirm", true)
        queueOrDispatch(
            JSONObject().put("type", "triggerRequested").put("ok", true)
                .put("source", source).put("callerName", name).put("callerNumber", number)
                .put("delaySeconds", delay).put("confirm", confirm).toString()
        )
    }

    private fun queueOrDispatch(eventJson: String) {
        runOnUiThread {
            if (pageReady) dispatchEventToPage(eventJson) else pendingEvent = eventJson
        }
    }

    // ---------- WebView events and media serving ----------

    private fun dispatchEventToPage(eventJson: String) {
        if (!::webView.isInitialized || isDestroyed) return
        if (Looper.myLooper() != Looper.getMainLooper()) {
            runOnUiThread { dispatchEventToPage(eventJson) }
            return
        }
        val script = "window.EscapeEvents && window.EscapeEvents.emit(${JSONObject.quote(eventJson)});"
        webView.evaluateJavascript(script, null)
    }

    private fun dispatchBackupEvent(type: String, error: String?, message: String?, result: JSONObject? = null) {
        val json = JSONObject().put("type", type).put("ok", error == null)
        if (error != null) json.put("error", error)
        if (message != null) json.put("message", message)
        if (result != null) json.put("result", result)
        runOnUiThread { dispatchEventToPage(json.toString()) }
    }

    private fun serveMedia(url: String): WebResourceResponse? {
        val id = url.removePrefix(MEDIA_URL_PREFIX).substringBefore('?').substringBefore('#')
        val file = mediaManager.fileFor(id) ?: return WebResourceResponse(
            "text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0))
        )
        return try {
            WebResourceResponse(mediaManager.mimeFor(id), null, file.inputStream())
        } catch (t: Throwable) {
            WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
        }
    }

    private fun ensureNotificationPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        if (askedNotificationThisProcess) return
        val granted = ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
        if (granted) return
        askedNotificationThisProcess = true
        ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQUEST_NOTIFICATIONS)
    }

    private fun isAssetUrl(url: String?): Boolean = url != null && url.startsWith(ASSET_PREFIX)

    // ---------- App lock and privacy ----------

    private fun reloadLockSettings() {
        val settings = currentSettings()
        settingAppLock = settings.optBoolean("appLock", false)
        settingLockBackground = settings.optBoolean("lockBackground", true)
        settingNeutralPreview = settings.optBoolean("neutralPreview", true)
    }

    private fun applyNeutralPreview() {
        if (settingNeutralPreview) {
            // Applied on pause; nothing to do while the app is visible.
        }
    }

    private fun clearSecureFlagIfAllowed() {
        if (!appLocked) window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }

    private fun buildLockOverlay(): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#0B1725"))
            setPadding(48, 48, 48, 48)
            addView(TextView(this@MainActivity).apply {
                text = "Escape is locked"
                textSize = 26f
                setTextColor(Color.parseColor("#F4EBDD"))
                gravity = Gravity.CENTER
            })
            addView(TextView(this@MainActivity).apply {
                text = "Use your fingerprint, face or screen lock to open the app."
                textSize = 15f
                setTextColor(Color.parseColor("#A9B6C9"))
                gravity = Gravity.CENTER
                setPadding(0, 16, 0, 32)
            })
            addView(Button(this@MainActivity).apply {
                text = "Unlock"
                setOnClickListener { if (!authInProgress) requestAuthentication() }
            })
        }
    }

    private fun showLockOverlay(show: Boolean) {
        if (::lockOverlay.isInitialized) {
            lockOverlay.visibility = if (show) android.view.View.VISIBLE else android.view.View.GONE
        }
    }

    private fun requestAuthentication() {
        if (!appLocked || authInProgress) return
        val keyguard = getSystemService(KeyguardManager::class.java)
        val hasBiometric = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
            (packageManager.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT) ||
                packageManager.hasSystemFeature(PackageManager.FEATURE_FACE) ||
                packageManager.hasSystemFeature("android.hardware.iris"))
        if (keyguard?.isDeviceSecure != true) {
            // Graceful fallback: no PIN, pattern or biometric is set on the phone.
            unlockNow()
            Toast.makeText(this, "No screen lock is set. Add one in phone settings to protect Escape.", Toast.LENGTH_LONG).show()
            return
        }
        if (hasBiometric) {
            try {
                authInProgress = true
                val prompt = BiometricPrompt.Builder(this)
                    .setTitle("Unlock Escape")
                    .setDescription("Use your biometric or device screen lock.")
                    .build()
                prompt.authenticate(CancellationSignal(), mainExecutor, biometricCallback)
                return
            } catch (t: Throwable) {
                authInProgress = false
                EscapeLog.add("Lock", "biometric prompt failed: ${t.message}")
            }
        }
        fallbackToDeviceCredential()
    }

    private fun fallbackToDeviceCredential() {
        val keyguard = getSystemService(KeyguardManager::class.java)
        val intent = keyguard?.createConfirmDeviceCredentialIntent("Unlock Escape", "Confirm your screen lock")
        if (intent != null) {
            try {
                @Suppress("DEPRECATION")
                run {
                    suppressNextStopLock = true
                    try {
                        startActivityForResult(intent, REQUEST_UNLOCK)
                    } catch (t: Throwable) {
                        suppressNextStopLock = false
                        throw t
                    }
                }
            } catch (t: Throwable) {
                EscapeLog.add("Lock", "credential prompt failed: ${t.message}")
                showLockOverlay(true)
            }
        } else {
            unlockNow()
        }
    }

    private fun unlockNow() {
        authInProgress = false
        appLocked = false
        showLockOverlay(false)
        clearSecureFlagIfAllowed()
        EscapeLog.add("Lock", "unlocked")
        dispatchEventToPage(JSONObject().put("type", "appUnlocked").toString())
        maybeInstallPendingUpdate()
    }

    companion object {
        private const val START_URL = "file:///android_asset/www/index.html"
        private const val ASSET_PREFIX = "file:///android_asset/"
        private const val MEDIA_URL_PREFIX = "https://escape.local/media/"
        private const val REQUEST_NOTIFICATIONS = 1001
        private const val REQUEST_UNLOCK = 1002
        private const val REQUEST_MEDIA_GALLERY = 2001
        private const val REQUEST_MEDIA_CAMERA = 2002
        private const val REQUEST_BACKUP_EXPORT = 3001
        private const val REQUEST_BACKUP_IMPORT = 3002
        private const val SHORTCUT_ID = "escape_fake_call"

        const val ACTION_TRIGGER_FAKE_CALL = "io.github.monkey453qw.escape.action.TRIGGER_FAKE_CALL"
        const val EXTRA_TRIGGER_SOURCE = "source"
        const val EXTRA_TRIGGER_NAME = "caller_name"
        const val EXTRA_TRIGGER_NUMBER = "caller_number"
        const val EXTRA_TRIGGER_DELAY = "delay_seconds"
    }
}
