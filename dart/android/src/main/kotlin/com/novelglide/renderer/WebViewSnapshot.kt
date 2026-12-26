package com.novelglide.renderer

/** A picture of a WebView, in one of two forms: a texture, or its pixels before Android 13. */
internal sealed class WebViewSnapshot {
    abstract val width: Int
    abstract val height: Int

    class Texture(
        override val width: Int,
        override val height: Int,
        val textureId: Long,
    ) : WebViewSnapshot()

    /** [pixels] are RGBA bytes, row by row with nothing between the rows. */
    class Pixels(
        override val width: Int,
        override val height: Int,
        val pixels: ByteArray,
    ) : WebViewSnapshot()
}
