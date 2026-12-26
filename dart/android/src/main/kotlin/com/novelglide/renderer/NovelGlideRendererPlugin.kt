package com.novelglide.renderer

import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.embedding.engine.plugins.FlutterPlugin.FlutterPluginBinding

/** The Android side of the package: it reads the page straight from its WebView. */
class NovelGlideRendererPlugin : FlutterPlugin {
    private var snapshotModule: WebViewSnapshotModule? = null
    private var snapshotChannel: WebViewSnapshotNativeApiChannel? = null

    override fun onAttachedToEngine(binding: FlutterPluginBinding) {
        val module = WebViewSnapshotModule(binding)
        snapshotModule = module
        snapshotChannel = WebViewSnapshotNativeApiChannel(binding.binaryMessenger, module)
    }

    override fun onDetachedFromEngine(binding: FlutterPluginBinding) {
        snapshotChannel?.dispose()
        snapshotChannel = null
        snapshotModule?.dispose()
        snapshotModule = null
    }
}
