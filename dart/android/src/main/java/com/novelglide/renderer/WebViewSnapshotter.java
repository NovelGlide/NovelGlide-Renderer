package com.novelglide.renderer;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.PorterDuff;
import android.media.Image;
import android.media.ImageReader;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.view.Surface;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import io.flutter.plugin.common.MethodChannel;
import java.nio.ByteBuffer;
import java.util.HashMap;
import java.util.Map;

/**
 * Draws a WebView into a picture of its own, with the GPU: a software canvas would make the page
 * redraw on the CPU and hold up the main thread, which Flutter also draws from.
 */
final class WebViewSnapshotter {
  private static final int BYTES_PER_PIXEL = 4;

  private final Handler mainHandler = new Handler(Looper.getMainLooper());
  private final HandlerThread readerThread = new HandlerThread("novel_glide_renderer.snapshot");
  private final Handler readerHandler;

  WebViewSnapshotter() {
    readerThread.start();
    readerHandler = new Handler(readerThread.getLooper());
  }

  void dispose() {
    readerThread.quitSafely();
  }

  /**
   * Answers [result] with the width, the height and the RGBA pixels (premultiplied) of what
   * [webView] draws now, or with null when it has no size.
   */
  void takeSnapshot(@NonNull WebView webView, @NonNull MethodChannel.Result result) {
    final int width = webView.getWidth();
    final int height = webView.getHeight();
    if (width == 0 || height == 0) {
      result.success(null);
      return;
    }

    final long startNanos = System.nanoTime(); // TEMP
    final ImageReader reader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 1);
    reader.setOnImageAvailableListener(
        (ImageReader source) -> {
          final long availableNanos = System.nanoTime(); // TEMP
          final Map<String, Object> snapshot = readSnapshot(source);
          android.util.Log.i("NGSnapshot", "availableUs=" + (availableNanos - startNanos) / 1000 + " copiedUs=" + (System.nanoTime() - startNanos) / 1000); // TEMP
          source.close();
          mainHandler.post(() -> result.success(snapshot));
        },
        readerHandler);

    final Surface surface = reader.getSurface();
    final Canvas canvas = surface.lockHardwareCanvas();
    try {
      canvas.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR);
      webView.draw(canvas);
    } finally {
      surface.unlockCanvasAndPost(canvas);
    }
    android.util.Log.i("NGSnapshot", "mainThreadDrawUs=" + (System.nanoTime() - startNanos) / 1000); // TEMP
  }

  private static Map<String, Object> readSnapshot(ImageReader reader) {
    try (Image image = reader.acquireNextImage()) {
      final int width = image.getWidth();
      final int height = image.getHeight();
      final Image.Plane plane = image.getPlanes()[0];
      final ByteBuffer buffer = plane.getBuffer();
      final int rowStride = plane.getRowStride();
      final int rowLength = width * BYTES_PER_PIXEL;
      // The rows of the buffer may be longer than those of the picture.
      final byte[] pixels = new byte[rowLength * height];
      for (int row = 0; row < height; row++) {
        buffer.position(row * rowStride);
        buffer.get(pixels, row * rowLength, rowLength);
      }

      final Map<String, Object> snapshot = new HashMap<>();
      snapshot.put("width", width);
      snapshot.put("height", height);
      snapshot.put("pixels", pixels);
      return snapshot;
    }
  }
}
