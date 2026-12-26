package com.novelglide.renderer

import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

/**
 * Hands the calls of the Dart `WebViewSnapshotNativeApiImpl` on to a [WebViewSnapshotNativeApi],
 * and its answers back. The names and arguments the channel carries are written only here and
 * there.
 */
internal class WebViewSnapshotNativeApiChannel(
    messenger: BinaryMessenger,
    private val nativeApi: WebViewSnapshotNativeApi,
) : MethodChannel.MethodCallHandler {
    private val channel = MethodChannel(messenger, "novel_glide_renderer/webview_snapshot")

    init {
        channel.setMethodCallHandler(this)
    }

    fun dispose() {
        channel.setMethodCallHandler(null)
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "waitForPaint" ->
                nativeApi.waitForPaint(readLong(call, "webViewIdentifier")) { answer ->
                    sendAnswer(answer, result) { null }
                }
            "takeSnapshot" ->
                nativeApi.takeSnapshot(readLong(call, "webViewIdentifier")) { answer ->
                    sendAnswer(answer, result) { snapshot -> snapshot?.let(::toMap) }
                }
            "releaseSnapshot" -> {
                nativeApi.releaseSnapshot(readLong(call, "textureId"))
                result.success(null)
            }
            else -> result.notImplemented()
        }
    }

    /** The channel answers with the exception when the argument is missing. */
    private fun readLong(call: MethodCall, name: String): Long =
        requireNotNull(call.argument<Number>(name)) {
            "${call.method} requires an int '$name' argument"
        }.toLong()

    private fun <T> sendAnswer(
        answer: Result<T>,
        result: MethodChannel.Result,
        toChannelValue: (T) -> Any?,
    ) {
        answer.fold(
            onSuccess = { value -> result.success(toChannelValue(value)) },
            onFailure = { error ->
                val code = (error as? WebViewSnapshotError)?.code ?: "SNAPSHOT_FAILED"
                result.error(code, error.message, null)
            },
        )
    }

    private fun toMap(snapshot: WebViewSnapshot): Map<String, Any> {
        val size = mapOf("width" to snapshot.width, "height" to snapshot.height)
        return when (snapshot) {
            is WebViewSnapshot.Texture -> size + ("textureId" to snapshot.textureId)
            is WebViewSnapshot.Pixels -> size + ("pixels" to snapshot.pixels)
        }
    }
}
