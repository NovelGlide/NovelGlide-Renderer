package com.novelglide.renderer

import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.embedding.engine.plugins.FlutterPlugin.FlutterPluginBinding

/** The Android side of the package: it reads the page straight from its WebView. */
class NovelGlideRendererPlugin : FlutterPlugin {
    private var snapshotDataSource: WebViewSnapshotDataSourceImpl? = null
    private var snapshotMethodCallHandler: WebViewSnapshotMethodCallHandler? = null

    override fun onAttachedToEngine(binding: FlutterPluginBinding) {
        val dataSource = WebViewSnapshotDataSourceImpl(binding)
        snapshotDataSource = dataSource
        snapshotMethodCallHandler =
            WebViewSnapshotMethodCallHandler(binding.binaryMessenger, dataSource)
    }

    override fun onDetachedFromEngine(binding: FlutterPluginBinding) {
        snapshotMethodCallHandler?.dispose()
        snapshotMethodCallHandler = null
        snapshotDataSource?.dispose()
        snapshotDataSource = null
    }
}
