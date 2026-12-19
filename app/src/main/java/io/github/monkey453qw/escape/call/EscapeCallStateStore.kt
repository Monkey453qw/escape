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

    const val PHASE_IDLE = CallStateMachine.PHASE_IDLE
    const val PHASE_SCHEDULED = CallStateMachine.PHASE_SCHEDULED
    const val PHASE_RINGING = CallStateMachine.PHASE_RINGING
    const val PHASE_ANSWERED = CallStateMachine.PHASE_ANSWERED
    const val PHASE_REJECTED = CallStateMachine.PHASE_REJECTED
    const val PHASE_MISSED = CallStateMachine.PHASE_MISSED
    const val PHASE_DISCONNECTED = CallStateMachine.PHASE_DISCONNECTED
    const val PHASE_FAILED = CallStateMachine.PHASE_FAILED

    private val machine = CallStateMachine()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val listeners = CopyOnWriteArrayList<(String) -> Unit>()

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
    var callerPhoto: String = ""
        private set

    @Volatile
    var lastEventAt: Long = 0L
        private set

    @Volatile
    var scheduledAtMillis: Long = 0L
        private set

    val scheduledRequestId: String?
        get() = machine.scheduledRequestId

    val phase: String
        get() = machine.phase

    fun addListener(listener: (String) -> Unit) {
        listeners.addIfAbsent(listener)
    }

    fun removeListener(listener: (String) -> Unit) {
        listeners.remove(listener)
    }

    /** Reserves the single countdown slot. Returns false when busy. */
    @Synchronized
    fun beginSchedule(
        requestId: String,
        callerName: String,
        callerNumber: String,
        delaySeconds: Int,
        callerPhoto: String = ""
    ): Boolean {
        if (!machine.beginSchedule(requestId)) return false
        this.callerName = callerName
        this.callerNumber = callerNumber
        this.callerPhoto = callerPhoto
        this.delaySeconds = delaySeconds
        this.scheduledAtMillis = System.currentTimeMillis() + delaySeconds * 1000L
        emit("countdownStarted", requestId = requestId)
        return true
    }

    /** Clears the reservation without an event (used when service start fails). */
    @Synchronized
    fun clearScheduled(requestId: String) {
        machine.clearScheduled(requestId)
        scheduledAtMillis = 0L
    }

    /**
     * Cancels the pending countdown. When [requestId] is null any pending
     * countdown is cancelled. Returns true when a countdown was cancelled.
     */
    @Synchronized
    fun cancelScheduled(requestId: String?, reason: String? = null): Boolean {
        val current = machine.cancelScheduled(requestId) ?: return false
        scheduledAtMillis = 0L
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
        val consumed = machine.consumeScheduled(requestId)
        if (consumed) scheduledAtMillis = 0L
        return consumed
    }

    @Synchronized
    fun onRinging(requestId: String?, name: String, number: String, photo: String = callerPhoto) {
        machine.onRinging(requestId)
        callerName = name
        callerNumber = number
        callerPhoto = photo
        emit("callRinging", requestId = requestId)
    }

    @Synchronized
    fun onAnswered(requestId: String?) {
        machine.onAnswered()
        emit("callAnswered", requestId = requestId)
    }

    @Synchronized
    fun onRejected(requestId: String?) {
        machine.onRejected()
        emit("callRejected", requestId = requestId)
    }

    @Synchronized
    fun onMissed(requestId: String?) {
        machine.onMissed()
        emit("callMissed", requestId = requestId)
    }

    @Synchronized
    fun onDisconnected(requestId: String?, cause: String) {
        machine.onDisconnected()
        emit("callDisconnected", requestId = requestId, error = cause)
    }

    @Synchronized
    fun callFailed(requestId: String?, name: String, number: String, code: String, message: String?) {
        machine.onFailed()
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
        put("bridgeVersion", io.github.monkey453qw.escape.bridge.BridgeValidation.BRIDGE_VERSION)
        put("phase", phase)
        put("scheduledRequestId", scheduledRequestId ?: JSONObject.NULL)
        put("delaySeconds", delaySeconds)
        put("callerName", callerName)
        put("callerNumber", callerNumber)
        put("callerPhoto", callerPhoto)
        put("lastEventAt", lastEventAt)
        put("scheduledAt", scheduledAtMillis)
        val remaining = if (phase == PHASE_SCHEDULED && scheduledAtMillis > 0L) {
            maxOf(0L, (scheduledAtMillis - System.currentTimeMillis() + 999L) / 1000L)
        } else 0L
        put("remainingSeconds", remaining)
    }
}
