package io.github.monkey453qw.escape

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.WindowInsets
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import io.github.monkey453qw.escape.bridge.EscapeBridge
import io.github.monkey453qw.escape.call.EscapeCallManager
import io.github.monkey453qw.escape.call.EscapeCallStateStore
import org.json.JSONObject
import java.io.ByteArrayInputStream

/**
 * Native shell. Hosts the offline WebView page and owns the bridge.
 *
 * The WebView loads only local assets from file:///android_asset/www/.
 * Network loads, external navigation and file access from scripts are blocked.
 */
class MainActivity : Activity() {

    private lateinit var webView: WebView
    private lateinit var bridge: EscapeBridge
    private val callManager: EscapeCallManager by lazy { EscapeCallManager(this) }
    private var askedNotificationThisProcess = false

    private val callStateListener: (String) -> Unit = { eventJson ->
        runOnUiThread { dispatchEventToPage(eventJson) }
    }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        callManager.registerOrUpdateAccount()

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
                    return !isTrustedLocalUrl(request?.url?.toString())
                }

                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                ): WebResourceResponse? {
                    if (!isTrustedLocalUrl(request?.url?.toString())) {
                        return WebResourceResponse(
                            "text/plain", "utf-8", ByteArrayInputStream(ByteArray(0))
                        )
                    }
                    return super.shouldInterceptRequest(view, request)
                }
            }
            setOnApplyWindowInsetsListener { view, insets ->
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    val bars = insets.getInsets(
                        WindowInsets.Type.systemBars() or WindowInsets.Type.ime()
                    )
                    view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                } else {
                    @Suppress("DEPRECATION")
                    view.setPadding(
                        insets.systemWindowInsetLeft,
                        insets.systemWindowInsetTop,
                        insets.systemWindowInsetRight,
                        insets.systemWindowInsetBottom
                    )
                }
                insets
            }
        }

        bridge = EscapeBridge(
            context = applicationContext,
            onOpenAccountSettings = {
                runOnUiThread { callManager.openAccountSettings() }
            },
            onRequestNotificationPermission = {
                runOnUiThread { ensureNotificationPermission() }
            }
        )
        webView.addJavascriptInterface(bridge, "EscapeNative")

        container.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        setContentView(container)

        if (savedInstanceState == null) {
            webView.loadUrl(START_URL)
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    override fun onStart() {
        super.onStart()
        EscapeCallStateStore.addListener(callStateListener)
    }

    override fun onStop() {
        EscapeCallStateStore.removeListener(callStateListener)
        super.onStop()
    }

    override fun onResume() {
        super.onResume()
        // Re-register so the account exists on first run, then let the page
        // re-read the account state after the user returns from phone settings.
        callManager.registerOrUpdateAccount()
        webView.post {
            webView.evaluateJavascript(
                "window.EscapeUI && window.EscapeUI.onEngineStatusChanged();",
                null
            )
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        EscapeCallStateStore.removeListener(callStateListener)
        if (::webView.isInitialized) {
            webView.removeJavascriptInterface("EscapeNative")
            webView.stopLoading()
            webView.destroy()
        }
        super.onDestroy()
    }

    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
            return
        }
        @Suppress("DEPRECATION")
        super.onBackPressed()
    }

    private fun dispatchEventToPage(eventJson: String) {
        if (!::webView.isInitialized || isDestroyed) return
        val script = "window.EscapeEvents && window.EscapeEvents.emit(${JSONObject.quote(eventJson)});"
        webView.evaluateJavascript(script, null)
    }

    private fun ensureNotificationPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        if (askedNotificationThisProcess) return
        val granted = ContextCompat.checkSelfPermission(
            this, Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) return
        askedNotificationThisProcess = true
        ActivityCompat.requestPermissions(
            this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQUEST_NOTIFICATIONS
        )
    }

    private fun isTrustedLocalUrl(url: String?): Boolean {
        return url != null && url.startsWith(TRUSTED_PREFIX)
    }

    companion object {
        private const val START_URL = "file:///android_asset/www/index.html"
        private const val TRUSTED_PREFIX = "file:///android_asset/"
        private const val REQUEST_NOTIFICATIONS = 1001
    }
}
