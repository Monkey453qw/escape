package io.github.monkey453qw.escape.diagnostics

/**
 * Small in-memory diagnostic ring. Debug logging is opt-in. When the setting
 * is off, only a short bounded event list is kept for the diagnostics screen.
 */
object EscapeLog {

    private const val MAX_LINES = 200
    private val lines = ArrayDeque<String>()

    @Synchronized
    fun add(tag: String, message: String) {
        val stamp = System.currentTimeMillis()
        lines.addLast("$stamp [$tag] ${message.replace('\n', ' ').take(300)}")
        while (lines.size > MAX_LINES) lines.removeFirst()
    }

    @Synchronized
    fun recent(): List<String> = lines.toList()

    @Synchronized
    fun clear() {
        lines.clear()
    }
}
