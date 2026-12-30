package com.novelglide.renderer

import android.graphics.Bitmap
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.nio.ByteBuffer
import java.util.concurrent.Executors

/**
 * Hands the calls of the Dart `WebViewSnapshotDataSourceImpl` on to a [WebViewSnapshotDataSource],
 * and its answers back. The names and arguments the channel carries are written only here and
 * there.
 */
internal class WebViewSnapshotMethodCallHandler(
    messenger: BinaryMessenger,
    private val dataSource: WebViewSnapshotDataSource,
) : MethodChannel.MethodCallHandler {
    private val channel = MethodChannel(messenger, "novel_glide_renderer/webview_snapshot")

    /**
     * A full screen of pixels is copied and sent from here: on the main thread, which Flutter also
     * draws from, that would hold up the page turn. A channel may be answered on any thread.
     */
    private val answerExecutor = Executors.newSingleThreadExecutor()

    init {
        channel.setMethodCallHandler(this)
    }

    fun dispose() {
        channel.setMethodCallHandler(null)
        answerExecutor.shutdown()
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "takeSnapshot" -> takeSnapshot(call, result)
            else -> result.notImplemented()
        }
    }

    private fun takeSnapshot(call: MethodCall, result: MethodChannel.Result) {
        // The channel answers with the exception when the argument is missing.
        val webViewIdentifier =
            requireNotNull(call.argument<Number>("webViewIdentifier")) {
                "takeSnapshot requires an int 'webViewIdentifier' argument"
            }
        dataSource.takeSnapshot(webViewIdentifier.toLong()) { answer ->
            answer.fold(
                onSuccess = { bitmap -> answerExecutor.execute { sendPixels(bitmap, result) } },
                onFailure = { error -> sendError(error, result) },
            )
        }
    }

    /** Running out of memory costs the picture, not the app. */
    private fun sendPixels(bitmap: Bitmap, result: MethodChannel.Result) {
        runCatching { toChannelValue(bitmap) }
            .fold(onSuccess = result::success, onFailure = { error -> sendError(error, result) })
    }

    private fun sendError(error: Throwable, result: MethodChannel.Result) {
        result.error("SNAPSHOT_FAILED", error.toString(), null)
    }

    /** The pixels of [bitmap], which is let go of. */
    private fun toChannelValue(bitmap: Bitmap): Map<String, Any> {
        val pixels = ByteArray(bitmap.byteCount)
        bitmap.copyPixelsToBuffer(ByteBuffer.wrap(pixels))
        val value = mapOf("width" to bitmap.width, "height" to bitmap.height, "pixels" to pixels)
        bitmap.recycle()
        return value
    }
}
