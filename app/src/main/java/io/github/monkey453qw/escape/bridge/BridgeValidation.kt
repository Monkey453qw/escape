package io.github.monkey453qw.escape.bridge

/**
 * Pure-Kotlin validation for everything that crosses the WebView bridge.
 *
 * The WebView is untrusted input. Every value is checked here before it reaches
 * Telecom, the delay service or storage. No Android classes are used so the
 * rules can be unit tested on the JVM.
 */
object BridgeValidation {

    const val BRIDGE_VERSION = 1

    /** Locked product rule: unanswered calls end by themselves after 30 seconds. */
    const val RING_TIMEOUT_SECONDS = 30

    /** Locked Milestone 1 delay choices. */
    val ALLOWED_DELAYS: Set<Int> = linkedSetOf(5, 10, 20)

    const val MAX_CALLER_NAME = 60
    const val MAX_CALLER_NUMBER = 20
    const val MAX_REQUEST_ID = 40
    const val MAX_DOCUMENT_TITLE = 120
    const val MAX_DOCUMENT_BODY = 10_000

    private val REQUEST_ID_PATTERN = Regex("^[A-Za-z0-9_-]{1,40}$")
    private val NUMBER_PATTERN = Regex("^\\+?[0-9]{2,19}$")
    private val NUMBER_SEPARATORS = Regex("[\\s\\-().]")
    private val WHITESPACE = Regex("\\s+")

    /**
     * Returns a clean caller name, or null when the name is invalid.
     * Rules: 1..60 characters after trimming, single spaces, no control characters.
     */
    fun normalizeCallerName(raw: String?): String? {
        if (raw == null) return null
        // Reject control characters (newlines, tabs, null) before collapsing spaces.
        if (raw.any { it.isISOControl() }) return null
        val name = raw.trim().replace(WHITESPACE, " ")
        if (name.isEmpty() || name.length > MAX_CALLER_NAME) return null
        return name
    }

    /**
     * Returns a compact phone number (optional leading +, then digits), or null.
     * Spaces, dashes, dots and brackets are removed before validation.
     */
    fun normalizeCallerNumber(raw: String?): String? {
        if (raw == null) return null
        val compact = raw.trim().replace(NUMBER_SEPARATORS, "")
        if (compact.isEmpty() || compact.length > MAX_CALLER_NUMBER) return null
        if (!NUMBER_PATTERN.matches(compact)) return null
        if (compact.count { it.isDigit() } < 2) return null
        return compact
    }

    /** Request ids are short, safe identifiers chosen by the page. */
    fun isValidRequestId(raw: String?): Boolean {
        return raw != null && REQUEST_ID_PATTERN.matches(raw)
    }

    /** Only the locked delay choices are accepted. */
    fun isValidDelay(seconds: Int): Boolean = ALLOWED_DELAYS.contains(seconds)

    /** Title for the local storage test document: 1..120 printable characters. */
    fun normalizeDocumentTitle(raw: String?): String? {
        if (raw == null) return null
        val title = raw.trim()
        if (title.isEmpty() || title.length > MAX_DOCUMENT_TITLE) return null
        if (title.any { it.isISOControl() }) return null
        return title
    }

    /** Body for the local storage test document: 1..10000 characters. */
    fun normalizeDocumentBody(raw: String?): String? {
        if (raw == null) return null
        if (raw.isBlank() || raw.length > MAX_DOCUMENT_BODY) return null
        return raw
    }
}

/** Error with a stable code that the page can map to a message. */
class BridgeException(val code: String, message: String) : Exception(message)

/** A validated incoming-call request. Ring timeout is always chosen in Kotlin. */
data class CallRequest(
    val requestId: String,
    val callerName: String,
    val callerNumber: String,
    val delaySeconds: Int,
    val ringTimeoutSeconds: Int = BridgeValidation.RING_TIMEOUT_SECONDS
)

/** A validated local document used by the storage test. */
data class DocumentRequest(
    val title: String,
    val body: String
)
