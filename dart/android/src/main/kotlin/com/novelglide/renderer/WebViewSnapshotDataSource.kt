package com.novelglide.renderer

import android.graphics.Bitmap

/** Pictures of what a WebView shows. */
internal interface WebViewSnapshotDataSource {
    /**
     * Answers once, on the main thread, with a picture of the visible part of the page, transparent
     * where the page is. Whoever gets it recycles it.
     *
     * It waits until every change made to the page so far can be drawn, and, while the app is out
     * of sight, until the app is back. It fails when the WebView is gone or doesn't draw.
     */
    fun takeSnapshot(webViewIdentifier: Long, onAnswer: (Result<Bitmap>) -> Unit)
}
