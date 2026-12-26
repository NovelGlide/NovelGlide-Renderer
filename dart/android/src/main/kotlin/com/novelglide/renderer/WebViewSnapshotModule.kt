package com.novelglide.renderer

import android.webkit.WebView
import io.flutter.embedding.engine.plugins.FlutterPlugin.FlutterPluginBinding
import io.flutter.plugins.webviewflutter.WebViewFlutterAndroidExternalApi

/**
 * Tells when a WebView is ready to draw its page, and takes pictures of it.
 *
 * The wait asks the WebView itself, through [WebView.postVisualStateCallback]. Counting frames,
 * in the page or in Flutter, can't tell: the page, the WebView and Flutter each draw on a clock
 * of their own, so a counted frame may still hold the page before.
 */
internal class WebViewSnapshotModule(
    private val binding: FlutterPluginBinding,
) : WebViewSnapshotNativeApi {
    private val snapshotter = WebViewSnapshotter(binding.textureRegistry)
    private var lastRequestId = 0L

    fun dispose() {
        snapshotter.dispose()
    }

    override fun waitForPaint(webViewIdentifier: Long, onAnswer: (Result<Unit>) -> Unit) {
        val webView = findWebView(webViewIdentifier)
        if (webView == null) {
            onAnswer(Result.failure(makeNoWebViewError()))
            return
        }
        webView.postVisualStateCallback(
            ++lastRequestId,
            object : WebView.VisualStateCallback() {
                override fun onComplete(requestId: Long) {
                    // From here on, the WebView's next draw shows the state asked about.
                    onAnswer(Result.success(Unit))
                }
            },
        )
    }

    override fun takeSnapshot(
        webViewIdentifier: Long,
        onAnswer: (Result<WebViewSnapshot?>) -> Unit,
    ) {
        val webView = findWebView(webViewIdentifier)
        if (webView == null) {
            onAnswer(Result.failure(makeNoWebViewError()))
            return
        }
        snapshotter.takeSnapshot(webView) { snapshot -> onAnswer(Result.success(snapshot)) }
    }

    override fun releaseSnapshot(textureId: Long) {
        snapshotter.releaseTexture(textureId)
    }

    private fun findWebView(webViewIdentifier: Long): WebView? =
        WebViewFlutterAndroidExternalApi.getWebView(binding, webViewIdentifier)

    private fun makeNoWebViewError() =
        WebViewSnapshotError("SNAPSHOT_NO_WEBVIEW", "no WebView for the given identifier")
}
