package com.novelglide.renderer

/**
 * What the native side does for the Dart `WebViewSnapshotDataSource`. The Dart and Swift
 * interfaces of the same name have the same methods, one for one: change all three together.
 *
 * Each `onAnswer` is called once, on the main thread. A failure is a [WebViewSnapshotError].
 */
internal interface WebViewSnapshotNativeApi {
    /** Answers once what the page holds now is ready to be shown. */
    fun waitForPaint(webViewIdentifier: Long, onAnswer: (Result<Unit>) -> Unit)

    /** Answers with a picture of what the WebView draws now, or with null when it has no size. */
    fun takeSnapshot(webViewIdentifier: Long, onAnswer: (Result<WebViewSnapshot?>) -> Unit)

    /** Gives back the texture a picture came in. */
    fun releaseSnapshot(textureId: Long)
}
