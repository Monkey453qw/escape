package io.github.monkey453qw.escape.bridge

import org.json.JSONArray
import org.json.JSONObject

/**
 * Pure validation for everything that crosses the WebView bridge.
 *
 * The WebView is untrusted input. Every value is checked here before it
 * reaches storage, media, export, backup or Telecom. No Android classes are
 * used, so these rules run in JVM unit tests too.
 */
object BridgeValidation {

    const val BRIDGE_VERSION = 2

    /** Locked product rule: unanswered calls end by themselves after 30 seconds. */
    const val RING_TIMEOUT_SECONDS = 30

    /** Locked delay choices: 5, 10, 20 and 30 seconds. */
    val ALLOWED_DELAYS: Set<Int> = linkedSetOf(5, 10, 20, 30)

    val ALLOWED_SKINS: Set<String> = linkedSetOf(
        "whatsapp", "instagram", "messenger", "reddit", "telegram", "imessage",
        "android_sms", "iphone_sms", "discord", "snapchat", "chatgpt", "claude",
        "gemini", "grok", "perplexity"
    )
    val ALLOWED_MESSAGE_KINDS: Set<String> = linkedSetOf("text", "image", "sticker", "reply", "call", "system")
    val ALLOWED_SENDERS: Set<String> = linkedSetOf("me", "them", "system")
    val ALLOWED_EXPORT_FORMATS: Set<String> = linkedSetOf("png", "jpeg", "webp")
    val ALLOWED_MEDIA_SOURCES: Set<String> = linkedSetOf("gallery", "camera")
    val ALLOWED_MEDIA_PURPOSES: Set<String> = linkedSetOf("message_image", "avatar", "background", "caller_photo")
    val ALLOWED_RINGTONES: Set<String> = linkedSetOf("System default", "Classic ring", "Soft pulse", "Silent")
    val ALLOWED_TRIGGER_SOURCES: Set<String> = linkedSetOf("shortcut", "tile", "tasker", "macrodroid", "adb", "intent", "app")
    val ALLOWED_CALL_EVENTS: Set<String> = linkedSetOf("countdown", "answered", "rejected", "missed", "disconnected", "failed")

    const val MAX_CALLER_NAME = 60
    const val MAX_CALLER_NUMBER = 20
    const val MAX_REQUEST_ID = 64
    const val MAX_ID = 64
    const val MAX_PROJECT_TITLE = 120
    const val MAX_MESSAGE_TEXT = 10_000
    const val MAX_MESSAGES = 500
    const val MAX_REACTIONS = 10
    const val MAX_PROJECT_JSON = 2_000_000
    const val MAX_SETTINGS_JSON = 200_000
    const val MAX_PRESETS = 100
    const val MAX_PRESET_JSON = 100_000
    const val MAX_REF = 300
    const val MAX_MEDIA_BYTES = 10L * 1024L * 1024L
    const val DEFAULT_CALLER_NUMBER = "0000000000"

    private val ID_PATTERN = Regex("^[A-Za-z0-9_-]{1,64}$")
    private val NUMBER_PATTERN = Regex("^\\+?[0-9]{2,19}$")
    private val NUMBER_SEPARATORS = Regex("[\\s\\-().]")
    private val WHITESPACE = Regex("\\s+")
    private val ASSET_REF = Regex("^asset:[a-z0-9_-]{1,30}$")
    private val MEDIA_REF = Regex("^media:[A-Za-z0-9_-]{6,48}$")
    private val SETTING_KEY = Regex("^[A-Za-z0-9_.-]{1,64}$")
    private val FILE_PREFIX = Regex("^[A-Za-z0-9_-]{1,24}$")

    /**
     * Returns a clean caller name, or null when the name is invalid.
     * Rules: 1..60 characters after trimming, single spaces, no control characters.
     */
    fun normalizeCallerName(raw: String?): String? {
        if (raw == null) return null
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
    fun isValidRequestId(raw: String?): Boolean = raw != null && ID_PATTERN.matches(raw)

    /** Only the locked delay choices are accepted. */
    fun isValidDelay(seconds: Int): Boolean = ALLOWED_DELAYS.contains(seconds)

    fun isValidId(raw: String?): Boolean = raw != null && ID_PATTERN.matches(raw)

    fun isValidSkin(raw: String?): Boolean = raw != null && ALLOWED_SKINS.contains(raw)

    /** Image references are local assets or native media ids. No URLs, no paths. */
    fun isValidImageRef(raw: String?): Boolean {
        if (raw.isNullOrEmpty()) return true
        if (raw.length > MAX_REF) return false
        return ASSET_REF.matches(raw) || MEDIA_REF.matches(raw)
    }

    fun normalizeMessageText(raw: String?): String? {
        if (raw == null) return null
        if (raw.length > MAX_MESSAGE_TEXT) return null
        if (raw.any { it == '\u0000' }) return null
        return raw
    }

    fun normalizeProjectTitle(raw: String?): String? {
        if (raw == null) return null
        if (raw.any { it.isISOControl() }) return null
        val title = raw.trim().replace(WHITESPACE, " ")
        if (title.isEmpty() || title.length > MAX_PROJECT_TITLE) return null
        return title
    }

    fun normalizeFilePrefix(raw: String?): String? {
        if (raw == null) return null
        val prefix = raw.trim()
        if (!FILE_PREFIX.matches(prefix)) return null
        return prefix
    }

    fun safeSlug(raw: String?): String {
        val slug = (raw ?: "chat").lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-')
        return slug.take(48).ifEmpty { "chat" }
    }

    /** Validates and returns a project object. Throws BridgeException on bad input. */
    fun parseProject(payload: JSONObject?): JSONObject {
        if (payload == null) fail("invalid_project", "Project data is missing.")
        val project = JSONObject(payload.toString())
        if (project.toString().length > MAX_PROJECT_JSON) fail("project_too_large", "Project is too large.")
        val id = project.optString("id", "")
        if (!isValidId(id)) fail("invalid_project_id", "Project id is invalid.")
        val title = normalizeProjectTitle(project.optString("title", ""))
            ?: fail("invalid_project_title", "Chat title must be 1 to $MAX_PROJECT_TITLE characters.")
        project.put("title", title)
        val skin = project.optString("skin", "")
        if (!isValidSkin(skin)) fail("invalid_skin", "Unknown chat style.")
        val platform = project.optString("platform", "ios")
        if (platform != "ios" && platform != "android") fail("invalid_platform", "Unknown interface.")
        val updatedAt = project.optLong("updatedAt", 0L)
        if (updatedAt < 0) fail("invalid_project_time", "Project time is invalid.")
        project.put("createdAt", project.optLong("createdAt", updatedAt))

        val contact = project.optJSONObject("contact") ?: JSONObject()
        val cName = contact.optString("name", "")
        if (cName.length > MAX_CALLER_NAME || cName.any { it.isISOControl() }) {
            fail("invalid_contact", "Contact name is invalid.")
        }
        val cSub = contact.optString("sub", "")
        if (cSub.length > 80 || cSub.any { it.isISOControl() }) fail("invalid_contact", "Contact status is invalid.")
        val cAvatar = contact.optString("avatar", "")
        if (!isValidImageRef(cAvatar)) fail("invalid_image_ref", "Contact photo reference is invalid.")
        val verified = contact.optBoolean("verified", false)
        contact.put("verified", verified)
        contact.put("avatar", cAvatar)
        project.put("contact", contact)

        val appearance = project.optJSONObject("appearance") ?: JSONObject()
        val bgImage = appearance.optString("bgImage", "")
        if (!isValidImageRef(bgImage)) fail("invalid_image_ref", "Background image reference is invalid.")
        appearance.put("bgImage", bgImage)
        val bgDim = appearance.optInt("bgDim", 25)
        val bgBlur = appearance.optInt("bgBlur", 0)
        if (bgDim !in 0..65 || bgBlur !in 0..12) fail("invalid_appearance", "Background values are out of range.")
        appearance.put("theme", if (appearance.optString("theme", "light") == "dark") "dark" else "light")
        appearance.put("bg", if (appearance.optString("bg", "default") == "gallery") "gallery" else "default")
        project.put("appearance", appearance)

        val members = project.optJSONArray("members") ?: JSONArray()
        if (members.length() > 100) fail("invalid_members", "Too many group members.")
        for (i in 0 until members.length()) {
            val m = members.opt(i)
            if (m !is String || m.length > MAX_CALLER_NAME || m.any { it.isISOControl() }) {
                fail("invalid_members", "Group member name is invalid.")
            }
        }
        project.put("isGroup", project.optBoolean("isGroup", false))
        project.put("groupMembers", members)

        val messages = project.optJSONArray("messages") ?: JSONArray()
        if (messages.length() > MAX_MESSAGES) fail("too_many_messages", "A chat can have at most $MAX_MESSAGES messages.")
        val seen = HashSet<String>()
        for (i in 0 until messages.length()) {
            val m = messages.optJSONObject(i) ?: fail("invalid_message", "Message data is invalid.")
            val mid = m.optString("id", "")
            if (!isValidId(mid)) fail("invalid_message_id", "Message id is invalid.")
            if (!seen.add(mid)) fail("duplicate_message_id", "Two messages have the same id.")
            val from = m.optString("from", "them")
            if (!ALLOWED_SENDERS.contains(from)) fail("invalid_message_sender", "Message sender is invalid.")
            var kind = m.optString("kind", "text")
            if (!ALLOWED_MESSAGE_KINDS.contains(kind)) fail("invalid_message_kind", "Message type is invalid.")
            if (from == "system") {
                kind = "system"
                m.put("kind", kind)
            }
            if (kind == "system" && from != "system") fail("invalid_message_kind", "System messages need the system sender.")
            val text = m.optString("text", "")
            if (normalizeMessageText(text) == null) fail("message_too_long", "Message text is too long.")
            if (!isValidImageRef(m.optString("image", ""))) fail("invalid_image_ref", "Image reference is invalid.")
            val replyText = m.optString("replyText", "")
            if (replyText.length > MAX_MESSAGE_TEXT) fail("message_too_long", "Reply text is too long.")
            val time = m.optString("time", "9:41")
            if (time.length > 12 || time.any { it.isISOControl() }) fail("invalid_message_time", "Message time is invalid.")
            val sender = m.optString("sender", "")
            if (sender.length > MAX_CALLER_NAME || sender.any { it.isISOControl() }) {
                fail("invalid_message_sender", "Message sender name is invalid.")
            }
            val reactions = m.optJSONArray("reactions") ?: JSONArray()
            if (reactions.length() > MAX_REACTIONS) fail("too_many_reactions", "Too many reactions.")
            for (j in 0 until reactions.length()) {
                val r = reactions.optJSONObject(j) ?: fail("invalid_reaction", "Reaction is invalid.")
                val e = r.optString("e", "")
                if (e.isEmpty() || e.length > 16) fail("invalid_reaction", "Reaction is invalid.")
                val n = r.optInt("n", 1)
                if (n !in 1..99) fail("invalid_reaction", "Reaction count is out of range.")
            }
            m.put("edited", m.optBoolean("edited", false))
            m.put("hideTime", m.optBoolean("hideTime", false))
            messages.put(i, m)
        }
        project.put("messages", messages)
        return project
    }

    fun parseSettings(raw: String?): JSONObject {
        if (raw == null || raw.length > MAX_SETTINGS_JSON) fail("invalid_settings", "Settings payload is missing or too large.")
        val obj = try { JSONObject(raw) } catch (e: Exception) { fail("invalid_settings", "Settings payload is not valid JSON.") }
        if (obj.length() > 300) fail("invalid_settings", "Too many settings.")
        val it = obj.keys()
        while (it.hasNext()) {
            val key = it.next()
            if (!SETTING_KEY.matches(key)) fail("invalid_settings", "Setting key is invalid.")
            val v = obj.opt(key)
            if (v !is String && v !is Number && v !is Boolean) fail("invalid_settings", "Setting value type is invalid.")
            if (v is String && v.length > 2000) fail("invalid_settings", "Setting value is too long.")
        }
        return obj
    }

    fun parsePresets(raw: String?): JSONArray {
        if (raw == null || raw.length > MAX_PRESET_JSON) fail("invalid_presets", "Preset payload is missing or too large.")
        val arr = try { JSONArray(raw) } catch (e: Exception) { fail("invalid_presets", "Preset payload is not valid JSON.") }
        if (arr.length() > MAX_PRESETS) fail("invalid_presets", "Too many presets.")
        for (i in 0 until arr.length()) {
            val p = arr.optJSONObject(i) ?: fail("invalid_presets", "Preset is invalid.")
            if (!isValidId(p.optString("id", ""))) fail("invalid_presets", "Preset id is invalid.")
            val name = normalizeCallerName(p.optString("name", "")) ?: fail("invalid_presets", "Preset caller name is invalid.")
            p.put("name", name)
            val numRaw = p.optString("number", "").trim()
            if (numRaw.isNotEmpty()) {
                val num = normalizeCallerNumber(numRaw) ?: fail("invalid_presets", "Preset number is invalid.")
                p.put("number", num)
            }
            if (!isValidDelay(p.optInt("sec", -1))) fail("invalid_presets", "Preset delay is invalid.")
            val photo = p.optString("photo", "")
            if (!isValidImageRef(photo)) fail("invalid_presets", "Preset photo reference is invalid.")
            p.put("photo", photo)
        }
        return arr
    }

    /** Validates a call request. Delay must be 5, 10, 20 or 30 seconds. */
    fun parseCallPayload(raw: String?): CallPayload {
        if (raw.isNullOrBlank() || raw.length > 8000) fail("invalid_payload", "Call payload is missing or too large.")
        val json = try { JSONObject(raw) } catch (e: Exception) { fail("invalid_payload", "Call payload is not valid JSON.") }
        val requestId = json.optString("requestId", "")
        if (!isValidRequestId(requestId)) fail("invalid_request_id", "Request id is missing or has an invalid format.")
        val callerName = normalizeCallerName(json.optString("callerName", ""))
            ?: fail("invalid_caller_name", "Caller name must be 1 to $MAX_CALLER_NAME characters.")
        val numberRaw = json.optString("callerNumber", "").trim()
        val callerNumber = if (numberRaw.isEmpty()) DEFAULT_CALLER_NUMBER else {
            normalizeCallerNumber(numberRaw)
                ?: fail("invalid_caller_number", "Caller number must be 2 to 19 digits. A leading + is allowed.")
        }
        if (!json.has("delaySeconds")) fail("invalid_delay", "Delay must be 5, 10, 20 or 30 seconds.")
        val delay = json.optInt("delaySeconds", -1)
        if (!isValidDelay(delay)) fail("invalid_delay", "Delay must be 5, 10, 20 or 30 seconds.")
        val photo = json.optString("photo", "")
        if (!isValidImageRef(photo)) fail("invalid_image_ref", "Caller photo reference is invalid.")
        var ringtone = json.optString("ringtone", "System default")
        if (!ALLOWED_RINGTONES.contains(ringtone)) ringtone = "System default"
        val source = json.optString("source", "app")
        return CallPayload(
            requestId = requestId,
            callerName = callerName,
            callerNumber = callerNumber,
            delaySeconds = delay,
            callerPhoto = photo,
            vibrate = json.optBoolean("vibrate", true),
            ringtone = ringtone,
            loopRingtone = json.optBoolean("loopRingtone", true),
            ringVolume = json.optInt("ringVolume", 80).coerceIn(0, 100),
            respectVolume = json.optBoolean("respectVolume", true),
            autoEnd = json.optBoolean("autoEnd", false),
            autoEndSeconds = json.optInt("autoEndSeconds", 60).coerceIn(10, 600),
            source = if (ALLOWED_TRIGGER_SOURCES.contains(source)) source else "intent"
        )
    }

    fun parseExportPayload(raw: String?): ExportSpec {
        if (raw.isNullOrBlank() || raw.length > 4000) fail("invalid_export", "Export payload is missing or too large.")
        val json = try { JSONObject(raw) } catch (e: Exception) { fail("invalid_export", "Export payload is not valid JSON.") }
        val format = json.optString("format", "png").lowercase()
        if (!ALLOWED_EXPORT_FORMATS.contains(format)) fail("invalid_export_format", "Use PNG, JPEG or WebP.")
        val quality = json.optInt("quality", 95).coerceIn(70, 100)
        val prefix = normalizeFilePrefix(json.optString("filePrefix", "escape_"))
            ?: fail("invalid_file_prefix", "Filename prefix must use 1 to 24 letters, digits, _ or -.")
        val title = safeSlug(json.optString("title", "chat"))
        val requestId = json.optString("requestId", "")
        if (!isValidRequestId(requestId)) fail("invalid_request_id", "Request id is invalid.")
        return ExportSpec(
            requestId = requestId,
            format = format,
            quality = quality,
            statusBar = json.optBoolean("statusBar", false),
            watermark = json.optBoolean("watermark", false),
            scalePercent = json.optInt("scalePercent", 100).coerceIn(50, 100),
            fileName = prefix + title + "." + if (format == "jpeg") "jpg" else format
        )
    }

    fun parseMediaRequest(raw: String?): MediaRequest {
        if (raw.isNullOrBlank() || raw.length > 1000) fail("invalid_media", "Media request is missing or too large.")
        val json = try { JSONObject(raw) } catch (e: Exception) { fail("invalid_media", "Media request is not valid JSON.") }
        val source = json.optString("source", "gallery")
        if (!ALLOWED_MEDIA_SOURCES.contains(source)) fail("invalid_media_source", "Media source must be gallery or camera.")
        val purpose = json.optString("purpose", "message_image")
        if (!ALLOWED_MEDIA_PURPOSES.contains(purpose)) fail("invalid_media_purpose", "Media purpose is not allowed.")
        return MediaRequest(source, purpose)
    }

    fun parseExportFile(raw: String?): String {
        if (raw.isNullOrBlank() || raw.length > 1000) fail("invalid_export", "Export reference is missing.")
        val json = try { JSONObject(raw) } catch (e: Exception) { fail("invalid_export", "Export reference is not valid JSON.") }
        val id = json.optString("exportId", "")
        if (!isValidId(id)) fail("invalid_export", "Export reference is invalid.")
        return id
    }

    /** Export pixel size equals the captured WebView content size. System bars are excluded. */
    data class ExportSpec(
        val requestId: String,
        val format: String,
        val quality: Int,
        val statusBar: Boolean = false,
        val watermark: Boolean = false,
        val scalePercent: Int = 100,
        val fileName: String
    )

    data class ExportDimensions(val width: Int, val height: Int, val statusBarIncluded: Boolean = false)

    /**
     * At the default scalePercent = 100, export pixels equal the WebView
     * content viewport pixels. The chat's own status bar is drawn inside that
     * viewport; Android's status and navigation bars are never captured.
     */
    fun exportDimensions(
        viewportWidthPx: Int,
        viewportHeightPx: Int,
        statusBar: Boolean,
        scalePercent: Int = 100
    ): ExportDimensions {
        if (viewportWidthPx <= 0 || viewportHeightPx <= 0) fail("invalid_viewport", "The content viewport is not ready.")
        val percent = scalePercent.coerceIn(50, 100)
        val w = (viewportWidthPx * percent / 100).coerceAtLeast(1)
        val h = (viewportHeightPx * percent / 100).coerceAtLeast(1)
        return ExportDimensions(w, h, statusBar)
    }

    data class CallPayload(
        val requestId: String,
        val callerName: String,
        val callerNumber: String,
        val delaySeconds: Int,
        val callerPhoto: String = "",
        val vibrate: Boolean = true,
        val ringtone: String = "System default",
        val loopRingtone: Boolean = true,
        val ringVolume: Int = 80,
        val respectVolume: Boolean = true,
        val autoEnd: Boolean = false,
        val autoEndSeconds: Int = 60,
        val source: String = "app",
        val ringTimeoutSeconds: Int = RING_TIMEOUT_SECONDS
    )

    data class MediaRequest(val source: String, val purpose: String)

    private fun fail(code: String, message: String): Nothing = throw BridgeException(code, message)
}

/** Error with a stable code that the page can map to a message. */
class BridgeException(val code: String, message: String) : Exception(message)
