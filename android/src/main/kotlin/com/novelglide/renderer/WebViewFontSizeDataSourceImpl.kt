package com.novelglide.renderer

import io.flutter.embedding.engine.plugins.FlutterPlugin.FlutterPluginBinding
import io.flutter.plugins.webviewflutter.WebViewFlutterAndroidExternalApi

internal class WebViewFontSizeDataSourceImpl(
    private val binding: FlutterPluginBinding,
) : WebViewFontSizeDataSource {
    override fun removeMinimumFontSize(webViewIdentifier: Long) {
        val webView =
            checkNotNull(WebViewFlutterAndroidExternalApi.getWebView(binding, webViewIdentifier)) {
                "no WebView for the given identifier"
            }
        webView.settings.minimumFontSize = SMALLEST_FONT_SIZE
        webView.settings.minimumLogicalFontSize = SMALLEST_FONT_SIZE
    }

    private companion object {
        /** The smallest number a WebView takes for either limit; both start at 8. */
        const val SMALLEST_FONT_SIZE = 1
    }
}
