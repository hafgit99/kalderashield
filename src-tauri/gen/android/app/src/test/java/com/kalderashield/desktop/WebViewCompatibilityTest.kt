package com.kalderashield.desktop

import com.kalderashield.desktop.security.WebViewCompatibility
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class WebViewCompatibilityTest {

    @Test
    fun testParseMajorVersion() {
        assertEquals(66, WebViewCompatibility.parseMajorVersion("66.0.3359.158"))
        assertEquals(111, WebViewCompatibility.parseMajorVersion("111.0.5563.57"))
        assertEquals(131, WebViewCompatibility.parseMajorVersion("131.0.6778.104"))
        assertEquals(128, WebViewCompatibility.parseMajorVersion("128.0.6613.88-mulch"))
        assertEquals(111, WebViewCompatibility.parseMajorVersion("111"))
        assertEquals(120, WebViewCompatibility.parseMajorVersion("  120.0.0.0  "))
        assertNull(WebViewCompatibility.parseMajorVersion(null))
        assertNull(WebViewCompatibility.parseMajorVersion(""))
        assertNull(WebViewCompatibility.parseMajorVersion("   "))
        assertNull(WebViewCompatibility.parseMajorVersion("dev-build"))
    }

    @Test
    fun testEvaluateSupportedAndUnsupportedVersions() {
        val oldWebView = WebViewCompatibility.evaluate("com.android.webview", "66.0.3359.158")
        assertFalse(oldWebView.isSupported)
        assertEquals(66, oldWebView.majorVersion)
        assertEquals("com.android.webview", oldWebView.packageName)
        assertEquals(111, oldWebView.minRequiredMajor)

        val borderBelow = WebViewCompatibility.evaluate("com.google.android.webview", "110.0.5481.153")
        assertFalse(borderBelow.isSupported)
        assertEquals(110, borderBelow.majorVersion)

        val borderExact = WebViewCompatibility.evaluate("com.google.android.webview", "111.0.5563.57")
        assertTrue(borderExact.isSupported)
        assertEquals(111, borderExact.majorVersion)

        val modern = WebViewCompatibility.evaluate("us.spotco.mulch_wv", "134.0.6998.39")
        assertTrue(modern.isSupported)
        assertEquals(134, modern.majorVersion)

        val unknownNull = WebViewCompatibility.evaluate(null, null)
        assertTrue(unknownNull.isSupported)
        assertNull(unknownNull.majorVersion)

        val unknownCustom = WebViewCompatibility.evaluate("org.custom.webview", "dev-build")
        assertTrue(unknownCustom.isSupported)
        assertNull(unknownCustom.majorVersion)
    }
}
