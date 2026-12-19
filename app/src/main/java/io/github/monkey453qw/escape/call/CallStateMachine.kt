package io.github.monkey453qw.escape.call

/**
 * Pure call state machine, independent of Android.
 *
 *   idle -> scheduled -> ringing -> answered -> disconnected
 *                                  -> rejected
 *                                  -> missed (30 second timeout)
 *
 * Scheduling is allowed only when no countdown is pending and no call is
 * ringing or answered. A stale countdown id can never trigger a call.
 */
class CallStateMachine {

    var phase: String = PHASE_IDLE
        private set

    var scheduledRequestId: String? = null
        private set

    @Synchronized
    fun beginSchedule(requestId: String): Boolean {
        if (scheduledRequestId != null) return false
        if (phase == PHASE_RINGING || phase == PHASE_ANSWERED) return false
        scheduledRequestId = requestId
        phase = PHASE_SCHEDULED
        return true
    }

    @Synchronized
    fun clearScheduled(requestId: String) {
        if (scheduledRequestId == requestId) {
            scheduledRequestId = null
            if (phase == PHASE_SCHEDULED) phase = PHASE_IDLE
        }
    }

    @Synchronized
    fun cancelScheduled(requestId: String?): String? {
        val current = scheduledRequestId ?: return null
        if (requestId != null && current != requestId) return null
        scheduledRequestId = null
        if (phase == PHASE_SCHEDULED) phase = PHASE_IDLE
        return current
    }

    @Synchronized
    fun consumeScheduled(requestId: String): Boolean {
        if (phase != PHASE_SCHEDULED || scheduledRequestId != requestId) return false
        scheduledRequestId = null
        return true
    }

    @Synchronized
    fun onRinging(requestId: String?) {
        if (requestId != null && scheduledRequestId != null && scheduledRequestId != requestId) return
        scheduledRequestId = null
        phase = PHASE_RINGING
    }

    @Synchronized
    fun onAnswered() {
        if (phase == PHASE_RINGING) phase = PHASE_ANSWERED
    }

    @Synchronized
    fun onRejected() {
        if (phase == PHASE_RINGING || phase == PHASE_ANSWERED) phase = PHASE_REJECTED
    }

    @Synchronized
    fun onMissed() {
        if (phase == PHASE_RINGING) phase = PHASE_MISSED
    }

    @Synchronized
    fun onDisconnected() {
        if (phase != PHASE_IDLE) phase = PHASE_DISCONNECTED
    }

    @Synchronized
    fun onFailed() {
        scheduledRequestId = null
        phase = PHASE_FAILED
    }

    @Synchronized
    fun reset() {
        scheduledRequestId = null
        phase = PHASE_IDLE
    }

    companion object {
        const val PHASE_IDLE = "idle"
        const val PHASE_SCHEDULED = "scheduled"
        const val PHASE_RINGING = "ringing"
        const val PHASE_ANSWERED = "answered"
        const val PHASE_REJECTED = "rejected"
        const val PHASE_MISSED = "missed"
        const val PHASE_DISCONNECTED = "disconnected"
        const val PHASE_FAILED = "failed"
    }
}
