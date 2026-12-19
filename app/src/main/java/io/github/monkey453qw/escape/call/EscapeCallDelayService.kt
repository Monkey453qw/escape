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
import io.github.monkey453qw.escape.storage.EscapePreferences
import org.json.JSONObject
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
 * The service holds a bounded partial wake lock for the countdown, then hands
 * the call to Telecom and stops. Telecom owns the call from that point.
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

        val settings = runCatching { JSONObject(EscapePreferences(this).settingsJson()) }.getOrElse { JSONObject() }
        val notification = buildNotification(callerName, callerNumber, delaySeconds, settings)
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
                        callerNumber = callerNumber,
                        callerPhoto = intent.getStringExtra(EXTRA_CALLER_PHOTO).orEmpty(),
                        vibrate = intent.getBooleanExtra(EXTRA_VIBRATE, true),
                        ringtone = intent.getStringExtra(EXTRA_RINGTONE) ?: "System default",
                        loopRingtone = intent.getBooleanExtra(EXTRA_LOOP_RINGTONE, true),
                        ringVolume = intent.getIntExtra(EXTRA_RING_VOLUME, 80),
                        respectVolume = intent.getBooleanExtra(EXTRA_RESPECT_VOLUME, true),
                        autoEnd = intent.getBooleanExtra(EXTRA_AUTO_END, false),
                        autoEndSeconds = intent.getIntExtra(EXTRA_AUTO_END_SECONDS, 60)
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

    private fun buildNotification(callerName: String, callerNumber: String, delaySeconds: Int, settings: JSONObject): Notification {
        val sound = settings.optBoolean("notifSound", false)
        val vibrate = settings.optBoolean("notifVibrate", false)
        val showDetails = settings.optBoolean("notifications", true) &&
            settings.optBoolean("notifCallStatus", true) && !settings.optBoolean("hideNotif", true)
        createNotificationChannel(sound, vibrate)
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
        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_call)
            .setContentTitle(if (showDetails) "Incoming call in ${seconds}s" else "Escape call starting")
            .setContentText(if (showDetails) "$who · $callerNumber" else "Countdown is running. Open Escape to cancel.")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(!(sound || vibrate))
            .setPriority(if (sound || vibrate) NotificationCompat.PRIORITY_DEFAULT else NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setContentIntent(contentIntent)
            .addAction(0, "Cancel", cancelPending)
        if (vibrate) builder.setVibrate(longArrayOf(0, 180))
        return builder.build()
    }

    private fun createNotificationChannel(sound: Boolean, vibrate: Boolean) {
        val manager = getSystemService(NotificationManager::class.java) ?: return
        val existing = manager.getNotificationChannel(CHANNEL_ID)
        val channel = existing ?: NotificationChannel(
            CHANNEL_ID,
            "Call countdown",
            if (sound || vibrate) NotificationManager.IMPORTANCE_DEFAULT else NotificationManager.IMPORTANCE_LOW
        ).apply { description = "Shows the countdown before a simulated call rings." }
        channel.enableVibration(vibrate)
        if (sound) {
            channel.setSound(android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION), null)
        } else {
            channel.setSound(null, null)
        }
        manager.createNotificationChannel(channel)
    }

    companion object {
        private const val CHANNEL_ID = "escape_call_countdown"
        private const val NOTIFICATION_ID = 101
        private const val WAKE_LOCK_TAG = "escape:call-countdown"

        const val ACTION_START = "io.github.monkey453qw.escape.action.START_COUNTDOWN"
        const val ACTION_CANCEL = "io.github.monkey453qw.escape.action.CANCEL_COUNTDOWN"
        const val EXTRA_REQUEST_ID = "extra_request_id"
        const val EXTRA_CALLER_NAME = "extra_caller_name"
        const val EXTRA_CALLER_NUMBER = "extra_caller_number"
        const val EXTRA_DELAY_SECONDS = "extra_delay_seconds"
        const val EXTRA_CALLER_PHOTO = "extra_caller_photo"
        const val EXTRA_VIBRATE = "extra_vibrate"
        const val EXTRA_RINGTONE = "extra_ringtone"
        const val EXTRA_LOOP_RINGTONE = "extra_loop_ringtone"
        const val EXTRA_RING_VOLUME = "extra_ring_volume"
        const val EXTRA_RESPECT_VOLUME = "extra_respect_volume"
        const val EXTRA_AUTO_END = "extra_auto_end"
        const val EXTRA_AUTO_END_SECONDS = "extra_auto_end_seconds"

        fun start(
            context: Context,
            requestId: String,
            callerName: String,
            callerNumber: String,
            delaySeconds: Int,
            callerPhoto: String = "",
            vibrate: Boolean = true,
            ringtone: String = "System default",
            loopRingtone: Boolean = true,
            ringVolume: Int = 80,
            respectVolume: Boolean = true,
            autoEnd: Boolean = false,
            autoEndSeconds: Int = 60
        ) {
            val intent = Intent(context, EscapeCallDelayService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_REQUEST_ID, requestId)
                putExtra(EXTRA_CALLER_NAME, callerName)
                putExtra(EXTRA_CALLER_NUMBER, callerNumber)
                putExtra(EXTRA_DELAY_SECONDS, delaySeconds)
                putExtra(EXTRA_CALLER_PHOTO, callerPhoto)
                putExtra(EXTRA_VIBRATE, vibrate)
                putExtra(EXTRA_RINGTONE, ringtone)
                putExtra(EXTRA_LOOP_RINGTONE, loopRingtone)
                putExtra(EXTRA_RING_VOLUME, ringVolume)
                putExtra(EXTRA_RESPECT_VOLUME, respectVolume)
                putExtra(EXTRA_AUTO_END, autoEnd)
                putExtra(EXTRA_AUTO_END_SECONDS, autoEndSeconds)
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
