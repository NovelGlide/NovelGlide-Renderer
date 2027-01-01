package com.novelglide.renderer

/** The limits a WebView puts on the size of its text. */
internal interface WebViewFontSizeDataSource {
    /**
     * Has the WebView draw text as small as the page asks for. Fails with an
     * [IllegalStateException] when the WebView is gone.
     */
    fun removeMinimumFontSize(webViewIdentifier: Long)
}
