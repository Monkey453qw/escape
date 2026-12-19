package io.github.monkey453qw.escape.bridge

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BridgeValidationTest {

    @Test
    fun bridgeVersionAndLockedCallRules() {
        assertEquals(2, BridgeValidation.BRIDGE_VERSION)
        assertEquals(30, BridgeValidation.RING_TIMEOUT_SECONDS)
        assertEquals(listOf(5, 10, 20, 30), BridgeValidation.ALLOWED_DELAYS.toList())
        assertEquals(15, BridgeValidation.ALLOWED_SKINS.size)
        assertTrue(BridgeValidation.ALLOWED_EXPORT_FORMATS.containsAll(listOf("png", "jpeg", "webp")))
    }

    @Test
    fun callerNameIsNormalizedAndValidated() {
        assertEquals("Mum", BridgeValidation.normalizeCallerName("  Mum  "))
        assertEquals("Dr Rao", BridgeValidation.normalizeCallerName("Dr   Rao"))
        assertNull(BridgeValidation.normalizeCallerName(""))
        assertNull(BridgeValidation.normalizeCallerName(null))
        assertNull(BridgeValidation.normalizeCallerName("t".repeat(61)))
        assertNull(BridgeValidation.normalizeCallerName("bad\nname"))
        assertNull(BridgeValidation.normalizeCallerName("null\u0000byte"))
    }

    @Test
    fun callerNumberIsNormalizedAndValidated() {
        assertEquals("+919876543210", BridgeValidation.normalizeCallerNumber("+91 98765-43210"))
        assertEquals("9876543210", BridgeValidation.normalizeCallerNumber("(987) 654.3210"))
        assertNull(BridgeValidation.normalizeCallerNumber(""))
        assertNull(BridgeValidation.normalizeCallerNumber("abc123"))
        assertNull(BridgeValidation.normalizeCallerNumber("1"))
        assertNull(BridgeValidation.normalizeCallerNumber("123;456"))
    }

    @Test
    fun delayOnlyAllowsLockedChoices() {
        assertTrue(BridgeValidation.isValidDelay(5))
        assertTrue(BridgeValidation.isValidDelay(10))
        assertTrue(BridgeValidation.isValidDelay(20))
        assertTrue(BridgeValidation.isValidDelay(30))
        assertFalse(BridgeValidation.isValidDelay(0))
        assertFalse(BridgeValidation.isValidDelay(6))
        assertFalse(BridgeValidation.isValidDelay(15))
        assertFalse(BridgeValidation.isValidDelay(60))
    }

    @Test
    fun callPayloadValidatesAllFields() {
        val ok = BridgeValidation.parseCallPayload(
            JSONObject()
                .put("requestId", "req-123")
                .put("callerName", "  Maya   Rao ")
                .put("callerNumber", "+91 98765 43210")
                .put("delaySeconds", 30)
                .put("photo", "media:m1234567890abcdef")
                .put("vibrate", false)
                .put("ringtone", "Soft pulse")
                .put("respectVolume", false)
                .put("ringVolume", 50)
                .put("autoEnd", true)
                .put("source", "tasker")
                .put("ringTimeoutSeconds", 999)
                .toString()
        )
        assertEquals("req-123", ok.requestId)
        assertEquals("Maya Rao", ok.callerName)
        assertEquals("+919876543210", ok.callerNumber)
        assertEquals(30, ok.delaySeconds)
        assertEquals("media:m1234567890abcdef", ok.callerPhoto)
        assertFalse(ok.vibrate)
        assertEquals("Soft pulse", ok.ringtone)
        assertEquals(50, ok.ringVolume)
        assertTrue(ok.autoEnd)
        assertEquals("tasker", ok.source)
        // Ring timeout is fixed in Kotlin and ignores the page value.
        assertEquals(30, ok.ringTimeoutSeconds)

        val optionalNumber = BridgeValidation.parseCallPayload(
            JSONObject().put("requestId", "r1").put("callerName", "Mom").put("callerNumber", "").put("delaySeconds", 5).toString()
        )
        assertEquals(BridgeValidation.DEFAULT_CALLER_NUMBER, optionalNumber.callerNumber)

        for (bad in listOf(
            JSONObject().put("requestId", "../x").put("callerName", "Mom").put("delaySeconds", 5),
            JSONObject().put("requestId", "r1").put("callerName", "").put("delaySeconds", 5),
            JSONObject().put("requestId", "r1").put("callerName", "Mom").put("delaySeconds", 15),
            JSONObject().put("requestId", "r1").put("callerName", "Mom").put("callerNumber", "12ab").put("delaySeconds", 5),
            JSONObject().put("requestId", "r1").put("callerName", "Mom").put("delaySeconds", 5).put("photo", "https://evil/x.jpg"),
            JSONObject().put("requestId", "r1").put("callerName", "Mom").put("delaySeconds", 5).put("photo", "file:///etc/passwd")
        )) {
            try {
                BridgeValidation.parseCallPayload(bad.toString())
                throw AssertionError("Expected bridge error for $bad")
            } catch (e: BridgeException) {
                assertNotNull(e.code)
            }
        }
    }

    @Test
    fun settingsRoundTripAndRejectUnsafeKeys() {
        val raw = JSONObject()
            .put("density", "Compact")
            .put("motion", "Reduced")
            .put("contrast", true)
            .put("quality", 95)
            .put("filePrefix", "exit_")
            .put("_recentClearedAt", 1766000000000L)
            .toString()
        val parsed = BridgeValidation.parseSettings(raw)
        assertEquals("Compact", parsed.getString("density"))
        assertEquals(95, parsed.getInt("quality"))
        assertEquals(1766000000000L, parsed.getLong("_recentClearedAt"))
        assertEquals(parsed.toString(), JSONObject(parsed.toString()).toString())

        for (bad in listOf(
            "not json",
            "[]",
            JSONObject().put("bad key", "x").toString(),
            JSONObject().put("x", JSONObject()).toString(),
            JSONObject().put("x", JSONArray()).toString(),
            JSONObject().put("x", "y".repeat(2001)).toString()
        )) {
            try {
                BridgeValidation.parseSettings(bad)
                throw AssertionError("Expected settings error for $bad")
            } catch (e: BridgeException) {
                assertNotNull(e.code)
            }
        }
    }

    @Test
    fun projectValidationCoversMessagesAndMediaRefs() {
        val project = JSONObject()
            .put("id", "p123")
            .put("title", "  Late   night  ")
            .put("skin", "whatsapp")
            .put("platform", "ios")
            .put("isGroup", true)
            .put("groupMembers", JSONArray().put("Maya").put("Noa"))
            .put("contact", JSONObject().put("name", "Maya").put("sub", "online").put("avatar", "media:m1234567890").put("verified", true))
            .put("appearance", JSONObject().put("theme", "dark").put("bg", "gallery").put("bgImage", "asset:wa").put("bgDim", 30).put("bgBlur", 2))
            .put(
                "messages", JSONArray()
                    .put(JSONObject().put("id", "m1").put("from", "them").put("kind", "reply").put("text", "**bold**").put("replyText", "Earlier").put("hideTime", true).put("edited", true).put("sender", "Maya").put("reactions", JSONArray().put(JSONObject().put("e", "❤️").put("n", 2))))
                    .put(JSONObject().put("id", "m2").put("from", "me").put("kind", "image").put("image", "media:m1234567890").put("time", "9:41"))
                    .put(JSONObject().put("id", "m3").put("from", "system").put("kind", "text").put("text", "Maya joined"))
            )
        val parsed = BridgeValidation.parseProject(project)
        assertEquals("Late night", parsed.getString("title"))
        assertEquals(3, parsed.getJSONArray("messages").length())
        assertEquals("system", parsed.getJSONArray("messages").getJSONObject(2).getString("kind"))
        assertTrue(parsed.getJSONObject("contact").getBoolean("verified"))
        assertEquals("Maya", parsed.getJSONArray("messages").getJSONObject(0).getString("sender"))

        fun bad(mutator: (JSONObject) -> Unit) {
            val copy = JSONObject(project.toString())
            mutator(copy)
            try {
                BridgeValidation.parseProject(copy)
                throw AssertionError("Expected project error")
            } catch (e: BridgeException) {
                assertNotNull(e.code)
            }
        }
        bad { it.put("skin", "fakebook") }
        bad { it.put("id", "../p") }
        bad { it.put("title", "x".repeat(121)) }
        bad { it.put("contact", JSONObject().put("avatar", "https://evil/a.png")) }
        bad { it.put("appearance", JSONObject().put("bgImage", "/data/data/x")) }
        bad { it.getJSONArray("messages").put(JSONObject().put("id", "m1").put("from", "them").put("kind", "text").put("text", "dup")) }
        bad { it.getJSONArray("messages").put(JSONObject().put("id", "m9").put("from", "them").put("kind", "voice").put("text", "no voice notes")) }
        bad { it.getJSONArray("messages").put(JSONObject().put("id", "m8").put("from", "them").put("kind", "text").put("text", "x".repeat(10001))) }
        bad { it.getJSONArray("messages").put(JSONObject().put("id", "m7").put("from", "them").put("kind", "text").put("text", "ok").put("image", "javascript:alert(1)")) }
    }

    @Test
    fun exportDefaultsToNoStatusBarAndKeepsViewportSize() {
        val spec = BridgeValidation.parseExportPayload(
            JSONObject().put("requestId", "exp1").put("format", "jpeg").put("quality", 95).put("filePrefix", "exit_").put("title", "Late night chat!").toString()
        )
        assertEquals("jpeg", spec.format)
        assertEquals(95, spec.quality)
        assertFalse("Status bar is off by default", spec.statusBar)
        assertFalse(spec.watermark)
        assertEquals("exit_late-night-chat.jpg", spec.fileName)
        val dims = BridgeValidation.exportDimensions(1080, 2160, spec.statusBar)
        assertEquals(1080, dims.width)
        assertEquals(2160, dims.height)
        assertFalse(dims.statusBarIncluded)

        val withBar = BridgeValidation.parseExportPayload(
            JSONObject().put("requestId", "exp2").put("format", "webp").put("statusBar", true).put("watermark", true).toString()
        )
        assertTrue(withBar.statusBar)
        assertTrue(withBar.watermark)
        val dims2 = BridgeValidation.exportDimensions(1080, 2160, withBar.statusBar)
        assertEquals(1080, dims2.width)
        assertEquals(2160, dims2.height)
        assertTrue(dims2.statusBarIncluded)

        try {
            BridgeValidation.parseExportPayload(JSONObject().put("requestId", "exp3").put("format", "gif").toString())
            throw AssertionError("Expected format error")
        } catch (e: BridgeException) {
            assertEquals("invalid_export_format", e.code)
        }
        try {
            BridgeValidation.parseExportPayload(JSONObject().put("requestId", "exp4").put("format", "png").put("filePrefix", "../bad").toString())
            throw AssertionError("Expected prefix error")
        } catch (e: BridgeException) {
            assertEquals("invalid_file_prefix", e.code)
        }
    }

    @Test
    fun presetsAndMediaRequestsAreValidated() {
        val presets = BridgeValidation.parsePresets(
            JSONArray().put(
                JSONObject().put("id", "c1").put("name", "Mom").put("number", "+91 98765 43210").put("sec", 30)
                    .put("photo", "media:m1234567890")
            ).toString()
        )
        assertEquals(30, presets.getJSONObject(0).getInt("sec"))
        assertEquals("+919876543210", presets.getJSONObject(0).getString("number"))

        val media = BridgeValidation.parseMediaRequest(JSONObject().put("source", "gallery").put("purpose", "avatar").toString())
        assertEquals("avatar", media.purpose)
        try {
            BridgeValidation.parseMediaRequest(JSONObject().put("source", "file").put("purpose", "avatar").toString())
            throw AssertionError("Expected media source error")
        } catch (e: BridgeException) {
            assertEquals("invalid_media_source", e.code)
        }
        try {
            BridgeValidation.parseMediaRequest(JSONObject().put("source", "camera").put("purpose", "arbitrary").toString())
            throw AssertionError("Expected media purpose error")
        } catch (e: BridgeException) {
            assertEquals("invalid_media_purpose", e.code)
        }
    }
}
