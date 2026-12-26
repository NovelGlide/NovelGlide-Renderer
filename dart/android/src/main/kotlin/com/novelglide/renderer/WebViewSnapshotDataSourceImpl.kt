package com.novelglide.renderer

import android.app.Activity
import android.app.Application
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.PorterDuff
import android.media.Image
import android.media.ImageReader
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.view.Surface
import android.webkit.WebView
import io.flutter.embedding.engine.plugins.FlutterPlugin.FlutterPluginBinding
import io.flutter.plugins.webviewflutter.WebViewFlutterAndroidExternalApi

/**
 * Has the WebView draw itself into a picture, with the GPU: a software canvas would make the page
 * redraw on the CPU and hold up the main thread, which Flutter also draws from.
 *
 * The WebView itself says when the page can be drawn ([WebView.postVisualStateCallback]). Counting
 * frames, in the page or in Flutter, can't tell: the page, the WebView and Flutter each draw on a
 * clock of their own, so a counted frame may still hold the page before.
 */
internal class WebViewSnapshotDataSourceImpl(
    private val binding: FlutterPluginBinding,
) : WebViewSnapshotDataSource, Application.ActivityLifecycleCallbacks {
    private val application = binding.applicationContext as Application
    private val mainHandler = Handler(Looper.getMainLooper())
    private val copyThread = HandlerThread("novel_glide_renderer.snapshot").apply { start() }
    private val copyHandler = Handler(copyThread.looper)

    /** The pictures still to be answered with. Main thread only, like all of the state here. */
    private val pendingRequests = mutableSetOf<SnapshotRequest>()

    private val startedActivities = mutableSetOf<Activity>()
    private val stoppedActivities = mutableSetOf<Activity>()

    /** Assumed until an activity stops: those started before the plugin was attached are unknown. */
    private var isAppInSight = true

    init {
        application.registerActivityLifecycleCallbacks(this)
    }

    fun dispose() {
        application.unregisterActivityLifecycleCallbacks(this)
        startedActivities.clear()
        stoppedActivities.clear()
        pendingRequests.forEach(SnapshotRequest::cancelAttempt)
        pendingRequests.clear()
        copyThread.quitSafely()
    }

    override fun takeSnapshot(webViewIdentifier: Long, onAnswer: (Result<Bitmap>) -> Unit) {
        val webView = WebViewFlutterAndroidExternalApi.getWebView(binding, webViewIdentifier)
        if (webView == null) {
            onAnswer(makeFailure("no WebView for the given identifier"))
            return
        }
        val request = SnapshotRequest(webView, onAnswer)
        pendingRequests.add(request)
        if (isInSight(request)) {
            request.startAttempt()
        }
    }

    // ── Leaving and coming back ───────────────────────────────────────────

    /** A WebView draws nothing while its activity is stopped, or while the whole app is. */
    private fun isInSight(request: SnapshotRequest): Boolean =
        isAppInSight && stoppedActivities.none(request::isShownIn)

    override fun onActivityStopped(activity: Activity) {
        startedActivities.remove(activity)
        stoppedActivities.add(activity)
        isAppInSight = startedActivities.isNotEmpty()
        pendingRequests.filterNot(::isInSight).forEach(SnapshotRequest::cancelAttempt)
    }

    /**
     * The activity that starts may be a new one: the system can destroy the one that was left
     * while the engine, and the WebView with it, lives on.
     */
    override fun onActivityStarted(activity: Activity) {
        stoppedActivities.remove(activity)
        startedActivities.add(activity)
        isAppInSight = true
        pendingRequests
            .filter { isInSight(it) && !it.isAttemptUnderWay }
            .forEach(SnapshotRequest::startAttempt)
    }

    override fun onActivityDestroyed(activity: Activity) {
        stoppedActivities.remove(activity)
    }

    override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) = Unit

    override fun onActivityResumed(activity: Activity) = Unit

    override fun onActivityPaused(activity: Activity) = Unit

    override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) = Unit

    // ── Taking one picture ────────────────────────────────────────────────

    /**
     * One picture asked for. Leaving the app cancels the attempt at it, and coming back starts
     * another one from the beginning, so the time away doesn't count towards [ATTEMPT_LIMIT_MS].
     */
    private inner class SnapshotRequest(
        private val webView: WebView,
        private val onAnswer: (Result<Bitmap>) -> Unit,
    ) {
        var isAttemptUnderWay = false
            private set

        /** Tells the attempt under way from a cancelled one, whose callbacks may still come. */
        private var attemptId = 0L

        /** Held here because nothing else holds it until its picture lands. */
        private var imageReader: ImageReader? = null

        private val giveUp = Runnable {
            finish(makeFailure("the WebView drew nothing within $ATTEMPT_LIMIT_MS ms"))
        }

        fun isShownIn(activity: Activity): Boolean =
            activity.window.decorView === webView.rootView

        fun startAttempt() {
            isAttemptUnderWay = true
            mainHandler.postDelayed(giveUp, ATTEMPT_LIMIT_MS)
            finishOnError {
                webView.postVisualStateCallback(
                    ++attemptId,
                    object : WebView.VisualStateCallback() {
                        override fun onComplete(requestId: Long) {
                            if (requestId == attemptId) {
                                finishOnError(::drawPage)
                            }
                        }
                    },
                )
            }
        }

        fun cancelAttempt() {
            isAttemptUnderWay = false
            attemptId++
            mainHandler.removeCallbacks(giveUp)
            // On the thread that may be reading from it.
            imageReader?.let { reader -> copyHandler.post(reader::close) }
            imageReader = null
        }

        private fun finish(answer: Result<Bitmap>) {
            cancelAttempt()
            pendingRequests.remove(this)
            onAnswer(answer)
        }

        /** Nobody above catches it: this runs in callbacks of the WebView and of the app. */
        private fun finishOnError(step: () -> Unit) {
            try {
                step()
            } catch (e: RuntimeException) {
                finish(Result.failure(e))
            }
        }

        private fun drawPage() {
            check(webView.width > 0 && webView.height > 0) { "the WebView has no size" }
            val reader =
                ImageReader.newInstance(webView.width, webView.height, PixelFormat.RGBA_8888, 1)
            imageReader = reader
            val drawnAttemptId = attemptId
            reader.setOnImageAvailableListener(
                { source ->
                    val picture = runCatching { source.acquireNextImage().use(::copyPicture) }
                    mainHandler.post { onPictureCopied(drawnAttemptId, picture) }
                },
                copyHandler,
            )
            drawInto(reader.surface)
        }

        private fun drawInto(surface: Surface) {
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

        private fun onPictureCopied(copiedAttemptId: Long, picture: Result<Bitmap>) {
            if (copiedAttemptId == attemptId) {
                finish(picture)
            } else {
                picture.getOrNull()?.recycle()
            }
        }
    }

    /** Waits for the GPU to finish [image], so not on the main thread. */
    private fun copyPicture(image: Image): Bitmap {
        val plane = image.planes[0]
        // The rows of the image may be longer than those of the picture.
        val rowWidth = plane.rowStride / plane.pixelStride
        val rows = Bitmap.createBitmap(rowWidth, image.height, Bitmap.Config.ARGB_8888)
        rows.copyPixelsFromBuffer(plane.buffer)
        if (rowWidth == image.width) {
            return rows
        }
        val picture = Bitmap.createBitmap(rows, 0, 0, image.width, image.height)
        rows.recycle()
        return picture
    }

    private fun makeFailure(reason: String): Result<Bitmap> =
        Result.failure(IllegalStateException(reason))

    private companion object {
        /** No drawing takes this long; it only keeps a hung WebView from holding up the reader. */
        const val ATTEMPT_LIMIT_MS = 2000L
    }
}
