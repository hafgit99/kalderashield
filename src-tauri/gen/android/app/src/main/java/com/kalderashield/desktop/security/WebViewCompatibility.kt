package com.kalderashield.desktop.security

import android.content.Context
import androidx.webkit.WebViewCompat

data class WebViewCompatibilityStatus(
  val isSupported: Boolean,
  val packageName: String?,
  val versionName: String?,
  val majorVersion: Int?,
  val minRequiredMajor: Int = WebViewCompatibility.MIN_SUPPORTED_WEBVIEW_MAJOR,
)

object WebViewCompatibility {
  // Tailwind CSS v4 officially requires Chromium/WebView 111+ (@layer, color-mix(), nesting)
  // and modern ES2021+ / Web Crypto support.
  const val MIN_SUPPORTED_WEBVIEW_MAJOR = 111

  private val LEADING_DIGITS_REGEX = Regex("^(\\d+)")

  fun parseMajorVersion(versionName: String?): Int? {
    val trimmed = versionName?.trim().orEmpty()
    if (trimmed.isEmpty()) return null
    val match = LEADING_DIGITS_REGEX.find(trimmed) ?: return null
    return match.groupValues[1].toIntOrNull()
  }

  fun evaluate(
    packageName: String?,
    versionName: String?,
    minRequiredMajor: Int = MIN_SUPPORTED_WEBVIEW_MAJOR,
  ): WebViewCompatibilityStatus {
    val major = parseMajorVersion(versionName)
    // Fail-open when a custom ROM or third-party WebView omits a numeric version prefix
    // so valid engines are never falsely blocked; the ES5 boot guard still catches boot errors.
    val supported = major == null || major >= minRequiredMajor
    return WebViewCompatibilityStatus(
      isSupported = supported,
      packageName = packageName,
      versionName = versionName,
      majorVersion = major,
      minRequiredMajor = minRequiredMajor,
    )
  }

  fun inspect(context: Context): WebViewCompatibilityStatus {
    return try {
      val pkg = WebViewCompat.getCurrentWebViewPackage(context)
      evaluate(pkg?.packageName, pkg?.versionName)
    } catch (_: Throwable) {
      evaluate(packageName = null, versionName = null)
    }
  }
}
