package io.github.monkey453qw.escape.bridge

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BridgeValidationTest {

    @Test
    fun bridgeVersionAndTimeoutAreLocked() {
        assertEquals(1, BridgeValidation.BRIDGE_VERSION)
        assertEquals(30, BridgeValidation.RING_TIMEOUT_SECONDS)
    }

    @Test
    fun callerNameAcceptsNormalNames() {
        assertEquals("Mum", BridgeValidation.normalizeCallerName("Mum"))
        assertEquals("Dr. A. Rao", BridgeValidation.normalizeCallerName("  Dr. A.  Rao  "))
        assertNull(BridgeValidation.normalizeCallerName(""))
        assertNull(BridgeValidation.normalizeCallerName("   "))
        assertNull(BridgeValidation.normalizeCallerName(null))
    }

    @Test
    fun callerNameRejectsBadInput() {
        assertNull(BridgeValidation.normalizeCallerName("a".repeat(61)))
        assertNull(BridgeValidation.normalizeCallerName("Bad\nName"))
        assertNull(BridgeValidation.normalizeCallerName("Bad\u0000Name"))
        assertEquals("a".repeat(60), BridgeValidation.normalizeCallerName("a".repeat(60)))
    }

    @Test
    fun callerNumberNormalizesSeparators() {
        assertEquals("+919876543210", BridgeValidation.normalizeCallerNumber("+91 98765-43210"))
        assertEquals("9876543210", BridgeValidation.normalizeCallerNumber("(987) 654.3210"))
        assertEquals("+112", BridgeValidation.normalizeCallerNumber("+112"))
    }

    @Test
    fun callerNumberRejectsBadInput() {
        assertNull(BridgeValidation.normalizeCallerNumber(""))
        assertNull(BridgeValidation.normalizeCallerNumber(null))
        assertNull(BridgeValidation.normalizeCallerNumber("abc123"))
        assertNull(BridgeValidation.normalizeCallerNumber("++12345"))
        assertNull(BridgeValidation.normalizeCallerNumber("+"))
        assertNull(BridgeValidation.normalizeCallerNumber("1"))
        assertNull(BridgeValidation.normalizeCallerNumber("+123456789012345678901"))
        assertNull(BridgeValidation.normalizeCallerNumber("123;456"))
    }

    @Test
    fun delayOnlyAllowsLockedChoices() {
        assertTrue(BridgeValidation.isValidDelay(5))
        assertTrue(BridgeValidation.isValidDelay(10))
        assertTrue(BridgeValidation.isValidDelay(20))
        assertFalse(BridgeValidation.isValidDelay(0))
        assertFalse(BridgeValidation.isValidDelay(6))
        assertFalse(BridgeValidation.isValidDelay(15))
        assertFalse(BridgeValidation.isValidDelay(60))
        assertFalse(BridgeValidation.isValidDelay(-5))
        assertEquals(listOf(5, 10, 20), BridgeValidation.ALLOWED_DELAYS.toList())
    }

    @Test
    fun requestIdMustBeShortAndSafe() {
        assertTrue(BridgeValidation.isValidRequestId("req-abc_123"))
        assertTrue(BridgeValidation.isValidRequestId("A".repeat(40)))
        assertFalse(BridgeValidation.isValidRequestId(""))
        assertFalse(BridgeValidation.isValidRequestId(null))
        assertFalse(BridgeValidation.isValidRequestId("has space"))
        assertFalse(BridgeValidation.isValidRequestId("../etc/passwd"))
        assertFalse(BridgeValidation.isValidRequestId("A".repeat(41)))
        assertFalse(BridgeValidation.isValidRequestId("id;rm -rf"))
    }

    @Test
    fun documentTitleAndBodyValidation() {
        assertEquals("Test chat", BridgeValidation.normalizeDocumentTitle("  Test chat  "))
        assertNull(BridgeValidation.normalizeDocumentTitle(""))
        assertNull(BridgeValidation.normalizeDocumentTitle(null))
        assertNull(BridgeValidation.normalizeDocumentTitle("t".repeat(121)))
        assertNull(BridgeValidation.normalizeDocumentTitle("bad\ntitle"))

        assertEquals("hello", BridgeValidation.normalizeDocumentBody("hello"))
        assertEquals("line 1\nline 2", BridgeValidation.normalizeDocumentBody("line 1\nline 2"))
        assertNull(BridgeValidation.normalizeDocumentBody(""))
        assertNull(BridgeValidation.normalizeDocumentBody("   "))
        assertNull(BridgeValidation.normalizeDocumentBody(null))
        assertNull(BridgeValidation.normalizeDocumentBody("b".repeat(10_001)))
    }
}
