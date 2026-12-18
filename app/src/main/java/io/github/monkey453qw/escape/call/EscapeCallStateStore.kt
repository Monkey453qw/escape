package io.github.monkey453qw.escape.call

import android.os.Handler
import android.os.Looper
import org.json.JSONObject
import java.util.concurrent.CopyOnWriteArrayList

/**
 * In-process source of truth for the fake-call state machine:
 *
 * scheduled -> ringing -> answered -> disconnected
 *                      -> rejected  -> disconnected
 *                      -> missed    -> disconnected (30 second timeout)
 *
 * The WebView only mirrors this state. Telecom and the connection object own
 * the real call lifecycle; this store records it and forwards events.
 */
object EscapeCallStateStore {

    const val PHASE_IDLE = "idle"
    const val PHASE_SCHEDULED = "scheduled"
    const val PHASE_RINGING = "ringing"
    const val PHASE_ANSWERED = "answered"
    const val PHASE_REJECTED = "rejected"
    const val PHASE_MISSED = "missed"
    const val PHASE_DISCONNECTED = "disconnected"
    const val PHASE_FAILED = "failed"

    private val mainHandler = Handler(Looper.getMainLooper())
    private val listeners = CopyOnWriteArrayList<(String) -> Unit>()

    @Volatile
    var scheduledRequestId: String? = null
        private set

    @Volatile
    var delaySeconds: Int = 0
        private set

    @Volatile
    var callerName: String = ""
        private set

    @Volatile
    var callerNumber: String = ""
        private set

    @Volatile
    var phase: String = PHASE_IDLE
        private set

    @Volatile
    var lastEventAt: Long = 0L
        private set

    fun addListener(listener: (String) -> Unit) {
        listeners.addIfAbsent(listener)
    }

    fun removeListener(listener: (String) -> Unit) {
        listeners.remove(listener)
    }

    /** Reserves the single countdown slot. Returns false when busy. */
    @Synchronized
    fun beginSchedule(requestId: String, callerName: String, callerNumber: String, delaySeconds: Int): Boolean {
        if (scheduledRequestId != null) return false
        if (phase == PHASE_RINGING || phase == PHASE_ANSWERED) return false
        this.scheduledRequestId = requestId
        this.callerName = callerName
        this.callerNumber = callerNumber
        this.delaySeconds = delaySeconds
        phase = PHASE_SCHEDULED
        emit("countdownStarted", requestId = requestId)
        return true
    }

    /** Clears the reservation without an event (used when service start fails). */
    @Synchronized
    fun clearScheduled(requestId: String) {
        if (scheduledRequestId == requestId) {
            scheduledRequestId = null
            if (phase == PHASE_SCHEDULED) phase = PHASE_IDLE
        }
    }

    /**
     * Cancels the pending countdown. When [requestId] is null any pending
     * countdown is cancelled. Returns true when a countdown was cancelled.
     */
    @Synchronized
    fun cancelScheduled(requestId: String?, reason: String? = null): Boolean {
        val current = scheduledRequestId ?: return false
        if (requestId != null && current != requestId) return false
        scheduledRequestId = null
        if (phase == PHASE_SCHEDULED) phase = PHASE_IDLE
        emit("countdownCancelled", requestId = current, error = reason)
        return true
    }

    /**
     * Called by the delay service when the countdown finishes.
     * Returns true only for the current request, so a stale service can never
     * trigger a call after a cancel.
     */
    @Synchronized
    fun consumeScheduled(requestId: String): Boolean {
        if (scheduledRequestId != requestId) return false
        scheduledRequestId = null
        return true
    }

    @Synchronized
    fun onRinging(requestId: String?, name: String, number: String) {
        phase = PHASE_RINGING
        callerName = name
        callerNumber = number
        emit("callRinging", requestId = requestId)
    }

    @Synchronized
    fun onAnswered(requestId: String?) {
        phase = PHASE_ANSWERED
        emit("callAnswered", requestId = requestId)
    }

    @Synchronized
    fun onRejected(requestId: String?) {
        phase = PHASE_REJECTED
        emit("callRejected", requestId = requestId)
    }

    @Synchronized
    fun onMissed(requestId: String?) {
        phase = PHASE_MISSED
        emit("callMissed", requestId = requestId)
    }

    @Synchronized
    fun onDisconnected(requestId: String?, cause: String) {
        phase = PHASE_DISCONNECTED
        emit("callDisconnected", requestId = requestId, error = cause)
    }

    @Synchronized
    fun callFailed(requestId: String?, name: String, number: String, code: String, message: String?) {
        phase = PHASE_FAILED
        callerName = name
        callerNumber = number
        emit("callFailed", requestId = requestId, error = code, message = message)
    }

    /** Builds the event JSON and posts it to WebView listeners on the main thread. */
    fun emit(eventType: String, requestId: String? = null, error: String? = null, message: String? = null) {
        lastEventAt = System.currentTimeMillis()
        val json = stateJson().apply {
            put("type", eventType)
            put("requestId", requestId ?: JSONObject.NULL)
            if (error != null) put("error", error)
            if (message != null) put("message", message)
        }.toString()
        mainHandler.post {
            for (listener in listeners) {
                runCatching { listener(json) }
            }
        }
    }

    /** Current state as JSON. The type field is added by [emit]. */
    @Synchronized
    fun stateJson(): JSONObject = JSONObject().apply {
        put("bridgeVersion", 1)
        put("phase", phase)
        put("scheduledRequestId", scheduledRequestId ?: JSONObject.NULL)
        put("delaySeconds", delaySeconds)
        put("callerName", callerName)
        put("callerNumber", callerNumber)
        put("lastEventAt", lastEventAt)
    }
}
