package com.novelglide.renderer

import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.PorterDuff
import android.hardware.HardwareBuffer
import android.media.ImageReader
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.view.Surface
import android.webkit.WebView
import androidx.annotation.RequiresApi
import io.flutter.view.TextureRegistry

/**
 * Draws a WebView into a picture of its own, with the GPU: a software canvas would make the page
 * redraw on the CPU and hold up the main thread, which Flutter also draws from.
 *
 * From Android 13 on the picture stays on the GPU and Flutter reads it as a texture, which the
 * Dart side gives back with [releaseTexture]. Before that Flutter can't wait for the GPU to
 * finish the picture and could show half of it, so its pixels are copied out, which does wait.
 */
internal class WebViewSnapshotter(private val textureRegistry: TextureRegistry) {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val copyThread = HandlerThread("novel_glide_renderer.snapshot").apply { start() }
    private val copyHandler = Handler(copyThread.looper)

    /**
     * The readers a picture is on its way to: nothing else holds them until it lands. One that is
     * no longer here has no answer to give. Main thread only.
     */
    private val pendingReaders = mutableSetOf<ImageReader>()

    private val textures = mutableMapOf<Long, SnapshotTexture>()

    fun dispose() {
        pendingReaders.toList().forEach(::abandon)
        textures.values.forEach(SnapshotTexture::release)
        textures.clear()
        copyThread.quitSafely()
    }

    /** Answers with a picture of what [webView] draws now, or with null when it has no size. */
    fun takeSnapshot(webView: WebView, onAnswer: (WebViewSnapshot?) -> Unit) {
        if (webView.width == 0 || webView.height == 0) {
            onAnswer(null)
            return
        }

        val reader =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                createTextureReader(webView, onAnswer)
            } else {
                createPixelReader(webView, onAnswer)
            }
        pendingReaders.add(reader)
        try {
            drawInto(reader.surface, webView)
        } catch (e: RuntimeException) {
            // The channel answers with the exception, so the picture must not answer too.
            abandon(reader)
            throw e
        }
    }

    /** Lets go of the texture a snapshot was answered with. */
    fun releaseTexture(textureId: Long) {
        textures.remove(textureId)?.release()
    }

    /** Closes [reader] without an answer, on the thread that may be reading from it. */
    private fun abandon(reader: ImageReader) {
        pendingReaders.remove(reader)
        copyHandler.post(reader::close)
    }

    private fun drawInto(surface: Surface, webView: WebView) {
        val canvas = surface.lockHardwareCanvas()
        try {
            canvas.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR)
            webView.draw(canvas)
        } finally {
            surface.unlockCanvasAndPost(canvas)
        }
        // Drawing marks the view as up to date, though the screen hasn't seen this page yet.
        // Without another draw the page before would stay on it.
        webView.invalidate()
    }

    // ── A texture for Flutter ─────────────────────────────────────────────

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private fun createTextureReader(
        webView: WebView,
        onAnswer: (WebViewSnapshot?) -> Unit,
    ): ImageReader {
        val reader =
            ImageReader.newInstance(
                webView.width,
                webView.height,
                PixelFormat.RGBA_8888,
                1,
                HardwareBuffer.USAGE_GPU_SAMPLED_IMAGE or HardwareBuffer.USAGE_GPU_COLOR_OUTPUT,
            )
        reader.setOnImageAvailableListener(
            { source ->
                if (pendingReaders.remove(source)) {
                    onAnswer(publishTexture(source))
                }
            },
            mainHandler,
        )
        return reader
    }

    private fun publishTexture(reader: ImageReader): WebViewSnapshot {
        val entry = textureRegistry.createImageTexture()
        entry.pushImage(reader.acquireNextImage())
        textures[entry.id()] = SnapshotTexture(entry, reader)

        return WebViewSnapshot.Texture(reader.width, reader.height, entry.id())
    }

    // ── Pixels, before Android 13 ─────────────────────────────────────────

    private fun createPixelReader(
        webView: WebView,
        onAnswer: (WebViewSnapshot?) -> Unit,
    ): ImageReader {
        val reader =
            ImageReader.newInstance(webView.width, webView.height, PixelFormat.RGBA_8888, 1)
        reader.setOnImageAvailableListener(
            { source ->
                val snapshot = readPixels(source)
                source.close()
                mainHandler.post {
                    if (pendingReaders.remove(source)) {
                        onAnswer(snapshot)
                    }
                }
            },
            copyHandler,
        )
        return reader
    }

    private fun readPixels(reader: ImageReader): WebViewSnapshot =
        reader.acquireNextImage().use { image ->
            val plane = image.planes[0]
            val buffer = plane.buffer
            val rowLength = image.width * BYTES_PER_PIXEL
            // The rows of the buffer may be longer than those of the picture.
            val pixels = ByteArray(rowLength * image.height)
            for (row in 0 until image.height) {
                buffer.position(row * plane.rowStride)
                buffer.get(pixels, row * rowLength, rowLength)
            }
            WebViewSnapshot.Pixels(image.width, image.height, pixels)
        }

    /** A picture lent to Flutter; its reader owns the memory, so both live as long. */
    private class SnapshotTexture(
        private val entry: TextureRegistry.ImageTextureEntry,
        private val reader: ImageReader,
    ) {
        fun release() {
            entry.release()
            reader.close()
        }
    }

    private companion object {
        const val BYTES_PER_PIXEL = 4
    }
}
