package io.github.monkey453qw.escape.call

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import io.github.monkey453qw.escape.MainActivity
import io.github.monkey453qw.escape.R
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Short foreground countdown that triggers the incoming call.
 *
 * Adapted from DDOneApps/Phony (FakeCallSchedulerService.kt), GPLv3.
 * Modifications: Escape package, "shortService" type on Android 14+, cancel
 * action with request id check, stale-request protection, Escape strings.
 *
 * The service is started only from the visible "Test incoming call" action.
 * It holds a bounded partial wake lock for the countdown, then hands the call
 * to Telecom and stops. Telecom owns the call from that point.
 */
class EscapeCallDelayService : Service() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var countdownJob: Job? = null
    private var wakeLock: PowerManager.WakeLock? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> handleStart(intent, startId)
            ACTION_CANCEL -> handleCancel(intent.getStringExtra(EXTRA_REQUEST_ID), startId)
            else -> stopSelf(startId)
        }
        return START_NOT_STICKY
    }

    private fun handleStart(intent: Intent, startId: Int) {
        val requestId = intent.getStringExtra(EXTRA_REQUEST_ID).orEmpty()
        val callerName = intent.getStringExtra(EXTRA_CALLER_NAME).orEmpty()
        val callerNumber = intent.getStringExtra(EXTRA_CALLER_NUMBER).orEmpty()
        val delaySeconds = intent.getIntExtra(EXTRA_DELAY_SECONDS, -1)

        val notification = buildNotification(callerName, callerNumber, delaySeconds)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        if (requestId.isBlank() || delaySeconds !in 1..120) {
            EscapeCallStateStore.cancelScheduled(requestId.ifBlank { null }, "invalid_service_request")
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf(startId)
            return
        }

        countdownJob?.cancel()
        countdownJob = serviceScope.launch {
            val powerManager = applicationContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
            val lock = powerManager?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, WAKE_LOCK_TAG)?.apply {
                setReferenceCounted(false)
                runCatching { acquire((delaySeconds + 5) * 1000L) }
            }
            wakeLock = lock
            try {
                delay(delaySeconds * 1000L)
                // Only the current request may trigger a call.
                if (EscapeCallStateStore.consumeScheduled(requestId)) {
                    EscapeCallManager(applicationContext).triggerIncomingCall(
                        requestId = requestId,
                        callerName = callerName,
                        callerNumber = callerNumber
                    )
                }
            } finally {
                runCatching { if (lock?.isHeld == true) lock.release() }
                if (wakeLock === lock) wakeLock = null
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf(startId)
            }
        }
    }

    private fun handleCancel(requestId: String?, startId: Int) {
        val current = EscapeCallStateStore.scheduledRequestId
        if (requestId != null && current != null && requestId != current) {
            // Stale cancel for an old request. Leave the current countdown alone.
            return
        }
        cancelCountdown(requestId)
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf(startId)
    }

    private fun cancelCountdown(requestId: String?) {
        countdownJob?.cancel()
        countdownJob = null
        runCatching { if (wakeLock?.isHeld == true) wakeLock?.release() }
        wakeLock = null
        EscapeCallStateStore.cancelScheduled(requestId, null)
    }

    override fun onDestroy() {
        countdownJob?.cancel()
        serviceScope.cancel()
        runCatching { if (wakeLock?.isHeld == true) wakeLock?.release() }
        wakeLock = null
        // Safety net: if the service dies while a countdown is pending, release it.
        EscapeCallStateStore.cancelScheduled(null, "service_stopped")
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun buildNotification(callerName: String, callerNumber: String, delaySeconds: Int): Notification {
        createNotificationChannel()
        val launchIntent = Intent(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        val contentIntent = PendingIntent.getActivity(
            this, 0, launchIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val cancelIntent = Intent(this, EscapeCallDelayService::class.java).apply {
            action = ACTION_CANCEL
            putExtra(EXTRA_REQUEST_ID, EscapeCallStateStore.scheduledRequestId.orEmpty())
        }
        val cancelPending = PendingIntent.getService(
            this, 1, cancelIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val who = callerName.ifBlank { callerNumber.ifBlank { "Unknown caller" } }
        val seconds = if (delaySeconds > 0) delaySeconds else EscapeCallStateStore.delaySeconds
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_call)
            .setContentTitle("Incoming call in ${seconds}s")
            .setContentText("$who · $callerNumber")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setContentIntent(contentIntent)
            .addAction(0, "Cancel", cancelPending)
            .build()
    }

    private fun createNotificationChannel() {
        val manager = getSystemService(NotificationManager::class.java) ?: return
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Call countdown",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Shows the countdown before a simulated call rings."
            setShowBadge(false)
        }
        manager.createNotificationChannel(channel)
    }

    companion object {
        private const val CHANNEL_ID = "escape_call_countdown"
        private const val NOTIFICATION_ID = 101
        private const val WAKE_LOCK_TAG = "escape:call-countdown"

        private const val ACTION_START = "io.github.monkey453qw.escape.action.START_COUNTDOWN"
        private const val ACTION_CANCEL = "io.github.monkey453qw.escape.action.CANCEL_COUNTDOWN"
        private const val EXTRA_REQUEST_ID = "extra_request_id"
        private const val EXTRA_CALLER_NAME = "extra_caller_name"
        private const val EXTRA_CALLER_NUMBER = "extra_caller_number"
        private const val EXTRA_DELAY_SECONDS = "extra_delay_seconds"

        fun start(
            context: Context,
            requestId: String,
            callerName: String,
            callerNumber: String,
            delaySeconds: Int
        ) {
            val intent = Intent(context, EscapeCallDelayService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_REQUEST_ID, requestId)
                putExtra(EXTRA_CALLER_NAME, callerName)
                putExtra(EXTRA_CALLER_NUMBER, callerNumber)
                putExtra(EXTRA_DELAY_SECONDS, delaySeconds)
            }
            context.startForegroundService(intent)
        }

        fun cancel(context: Context, requestId: String) {
            val intent = Intent(context, EscapeCallDelayService::class.java).apply {
                action = ACTION_CANCEL
                putExtra(EXTRA_REQUEST_ID, requestId)
            }
            runCatching { context.startService(intent) }
        }
    }
}
