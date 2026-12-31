package com.novelglide.renderer

import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

/**
 * Hands the calls of the Dart `AndroidWebViewSettingsDataSourceImpl` on to a
 * [WebViewFontSizeDataSource]. The names and arguments the channel carries are written only here
 * and there.
 */
internal class WebViewFontSizeMethodCallHandler(
    messenger: BinaryMessenger,
    private val dataSource: WebViewFontSizeDataSource,
) : MethodChannel.MethodCallHandler {
    private val channel = MethodChannel(messenger, "novel_glide_renderer/webview_font_size")

    init {
        channel.setMethodCallHandler(this)
    }

    fun dispose() {
        channel.setMethodCallHandler(null)
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "removeMinimumFontSize" -> removeMinimumFontSize(call, result)
            else -> result.notImplemented()
        }
    }

    private fun removeMinimumFontSize(call: MethodCall, result: MethodChannel.Result) {
        // The channel answers with the exception when the argument is missing.
        val webViewIdentifier =
            requireNotNull(call.argument<Number>("webViewIdentifier")) {
                "removeMinimumFontSize requires an int 'webViewIdentifier' argument"
            }
        runCatching { dataSource.removeMinimumFontSize(webViewIdentifier.toLong()) }
            .fold(
                onSuccess = { result.success(null) },
                onFailure = { error -> result.error("FONT_SIZE_FAILED", error.toString(), null) },
            )
    }
}
