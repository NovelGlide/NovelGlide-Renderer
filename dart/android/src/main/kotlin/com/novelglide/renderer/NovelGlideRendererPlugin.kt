package com.novelglide.renderer

import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.embedding.engine.plugins.FlutterPlugin.FlutterPluginBinding

/** The Android side of the package: what the Dart side needs of the WebView itself. */
class NovelGlideRendererPlugin : FlutterPlugin {
    private var snapshotDataSource: WebViewSnapshotDataSourceImpl? = null
    private var snapshotMethodCallHandler: WebViewSnapshotMethodCallHandler? = null
    private var fontSizeMethodCallHandler: WebViewFontSizeMethodCallHandler? = null

    override fun onAttachedToEngine(binding: FlutterPluginBinding) {
        val dataSource = WebViewSnapshotDataSourceImpl(binding)
        snapshotDataSource = dataSource
        snapshotMethodCallHandler =
            WebViewSnapshotMethodCallHandler(binding.binaryMessenger, dataSource)
        fontSizeMethodCallHandler =
            WebViewFontSizeMethodCallHandler(
                binding.binaryMessenger,
                WebViewFontSizeDataSourceImpl(binding),
            )
    }

    override fun onDetachedFromEngine(binding: FlutterPluginBinding) {
        fontSizeMethodCallHandler?.dispose()
        fontSizeMethodCallHandler = null
        snapshotMethodCallHandler?.dispose()
        snapshotMethodCallHandler = null
        snapshotDataSource?.dispose()
        snapshotDataSource = null
    }
}
