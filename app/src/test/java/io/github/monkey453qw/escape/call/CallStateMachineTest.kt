package io.github.monkey453qw.escape.call

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CallStateMachineTest {

    @Test
    fun scheduledToRingingAnsweredThenDisconnected() {
        val m = CallStateMachine()
        assertEquals(CallStateMachine.PHASE_IDLE, m.phase)
        assertTrue(m.beginSchedule("req1"))
        assertEquals("req1", m.scheduledRequestId)
        assertEquals(CallStateMachine.PHASE_SCHEDULED, m.phase)
        // A stale countdown cannot trigger the call.
        assertFalse(m.consumeScheduled("other"))
        assertTrue(m.consumeScheduled("req1"))
        assertNull(m.scheduledRequestId)
        m.onRinging("req1")
        assertEquals(CallStateMachine.PHASE_RINGING, m.phase)
        m.onAnswered()
        assertEquals(CallStateMachine.PHASE_ANSWERED, m.phase)
        m.onDisconnected()
        assertEquals(CallStateMachine.PHASE_DISCONNECTED, m.phase)
        // A new call can start after the old one is disconnected.
        assertTrue(m.beginSchedule("req2"))
        assertEquals(CallStateMachine.PHASE_SCHEDULED, m.phase)
    }

    @Test
    fun cancelPreventsTheCountdownFromFiring() {
        val m = CallStateMachine()
        assertTrue(m.beginSchedule("req1"))
        assertEquals("req1", m.cancelScheduled("req1"))
        assertEquals(CallStateMachine.PHASE_IDLE, m.phase)
        assertNull(m.scheduledRequestId)
        assertFalse(m.consumeScheduled("req1"))
        // Wrong id does not cancel the active countdown.
        assertTrue(m.beginSchedule("req2"))
        assertNull(m.cancelScheduled("req1"))
        assertEquals("req2", m.scheduledRequestId)
        assertEquals("req2", m.cancelScheduled(null))
    }

    @Test
    fun rejectedAndMissedPaths() {
        val rejected = CallStateMachine()
        assertTrue(rejected.beginSchedule("r1"))
        assertTrue(rejected.consumeScheduled("r1"))
        rejected.onRinging("r1")
        rejected.onRejected()
        assertEquals(CallStateMachine.PHASE_REJECTED, rejected.phase)
        rejected.onDisconnected()
        assertEquals(CallStateMachine.PHASE_DISCONNECTED, rejected.phase)

        val missed = CallStateMachine()
        assertTrue(missed.beginSchedule("r2"))
        assertTrue(missed.consumeScheduled("r2"))
        missed.onRinging("r2")
        missed.onMissed()
        assertEquals(CallStateMachine.PHASE_MISSED, missed.phase)
        missed.onDisconnected()
        assertEquals(CallStateMachine.PHASE_DISCONNECTED, missed.phase)

        // Idle call cannot be answered or missed.
        val idle = CallStateMachine()
        idle.onAnswered()
        assertEquals(CallStateMachine.PHASE_IDLE, idle.phase)
        idle.onMissed()
        assertEquals(CallStateMachine.PHASE_IDLE, idle.phase)
    }

    @Test
    fun onlyOneCallCanBePendingOrActive() {
        val m = CallStateMachine()
        assertTrue(m.beginSchedule("r1"))
        assertFalse(m.beginSchedule("r2"))
        assertTrue(m.consumeScheduled("r1"))
        m.onRinging("r1")
        assertFalse(m.beginSchedule("r2"))
        m.onAnswered()
        assertFalse(m.beginSchedule("r2"))
        m.onRejected()
        assertTrue("Rejected call is no longer active", m.beginSchedule("r3"))
    }

    @Test
    fun failureReleasesBusyState() {
        val m = CallStateMachine()
        assertTrue(m.beginSchedule("r1"))
        m.onFailed()
        assertEquals(CallStateMachine.PHASE_FAILED, m.phase)
        assertNull(m.scheduledRequestId)
        assertTrue(m.beginSchedule("r2"))
    }
}
