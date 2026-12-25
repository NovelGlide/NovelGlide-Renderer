package com.novelglide.renderer;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.PorterDuff;
import android.hardware.HardwareBuffer;
import android.media.Image;
import android.media.ImageReader;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.view.Surface;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.annotation.RequiresApi;
import io.flutter.plugin.common.MethodChannel;
import io.flutter.view.TextureRegistry;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * Draws a WebView into a picture of its own, with the GPU: a software canvas would make the page
 * redraw on the CPU and hold up the main thread, which Flutter also draws from.
 *
 * <p>From Android 13 on the picture stays on the GPU and Flutter reads it as a texture, which the
 * Dart side gives back with {@link #releaseTexture}. Before that Flutter can't wait for the GPU to
 * finish the picture and could show half of it, so its pixels are copied out, which does wait.
 */
final class WebViewSnapshotter {
  private static final int BYTES_PER_PIXEL = 4;

  private final TextureRegistry textureRegistry;
  private final Handler mainHandler = new Handler(Looper.getMainLooper());
  private final HandlerThread copyThread = new HandlerThread("novel_glide_renderer.snapshot");
  private final Handler copyHandler;

  /**
   * The readers a picture is on its way to: nothing else holds them until it lands. One that is no
   * longer here has no answer to give. Main thread only.
   */
  private final Set<ImageReader> pendingReaders = new HashSet<>();

  private final Map<Long, SnapshotTexture> textures = new HashMap<>();

  WebViewSnapshotter(@NonNull TextureRegistry textureRegistry) {
    this.textureRegistry = textureRegistry;
    copyThread.start();
    copyHandler = new Handler(copyThread.getLooper());
  }

  void dispose() {
    for (ImageReader reader : new ArrayList<>(pendingReaders)) {
      abandon(reader);
    }
    for (SnapshotTexture texture : textures.values()) {
      texture.release();
    }
    textures.clear();
    copyThread.quitSafely();
  }

  /** Answers [result] with a picture of what [webView] draws now, or with null when it has no size. */
  void takeSnapshot(@NonNull WebView webView, @NonNull MethodChannel.Result result) {
    if (webView.getWidth() == 0 || webView.getHeight() == 0) {
      result.success(null);
      return;
    }

    final ImageReader reader =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            ? createTextureReader(webView, result)
            : createPixelReader(webView, result);
    pendingReaders.add(reader);
    try {
      drawInto(reader.getSurface(), webView);
    } catch (RuntimeException e) {
      // The channel answers with the exception, so the picture must not answer too.
      abandon(reader);
      throw e;
    }
  }

  /** Lets go of the texture a snapshot was answered with. */
  void releaseTexture(long textureId) {
    final SnapshotTexture texture = textures.remove(textureId);
    if (texture != null) {
      texture.release();
    }
  }

  /** Closes [reader] without an answer, on the thread that may be reading from it. */
  private void abandon(ImageReader reader) {
    pendingReaders.remove(reader);
    copyHandler.post(reader::close);
  }

  private static void drawInto(Surface surface, WebView webView) {
    final Canvas canvas = surface.lockHardwareCanvas();
    try {
      canvas.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR);
      webView.draw(canvas);
    } finally {
      surface.unlockCanvasAndPost(canvas);
    }
    // Drawing marks the view as up to date, though the screen hasn't seen this page yet. Without
    // another draw the page before would stay on it.
    webView.invalidate();
  }

  // ── A texture for Flutter ─────────────────────────────────────────────

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private ImageReader createTextureReader(WebView webView, MethodChannel.Result result) {
    final ImageReader reader =
        ImageReader.newInstance(
            webView.getWidth(),
            webView.getHeight(),
            PixelFormat.RGBA_8888,
            1,
            HardwareBuffer.USAGE_GPU_SAMPLED_IMAGE | HardwareBuffer.USAGE_GPU_COLOR_OUTPUT);
    reader.setOnImageAvailableListener(
        (ImageReader source) -> {
          if (pendingReaders.remove(source)) {
            result.success(publishTexture(source));
          }
        },
        mainHandler);
    return reader;
  }

  private Map<String, Object> publishTexture(ImageReader reader) {
    final TextureRegistry.ImageTextureEntry entry = textureRegistry.createImageTexture();
    entry.pushImage(reader.acquireNextImage());
    textures.put(entry.id(), new SnapshotTexture(entry, reader));

    final Map<String, Object> snapshot = new HashMap<>();
    snapshot.put("width", reader.getWidth());
    snapshot.put("height", reader.getHeight());
    snapshot.put("textureId", entry.id());
    return snapshot;
  }

  // ── Pixels, before Android 13 ─────────────────────────────────────────

  private ImageReader createPixelReader(WebView webView, MethodChannel.Result result) {
    final ImageReader reader =
        ImageReader.newInstance(
            webView.getWidth(), webView.getHeight(), PixelFormat.RGBA_8888, 1);
    reader.setOnImageAvailableListener(
        (ImageReader source) -> {
          final Map<String, Object> snapshot = readPixels(source);
          source.close();
          mainHandler.post(
              () -> {
                if (pendingReaders.remove(source)) {
                  result.success(snapshot);
                }
              });
        },
        copyHandler);
    return reader;
  }

  private static Map<String, Object> readPixels(ImageReader reader) {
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

  /** A picture lent to Flutter; its reader owns the memory, so both live as long. */
  private static final class SnapshotTexture {
    private final TextureRegistry.ImageTextureEntry entry;
    private final ImageReader reader;

    SnapshotTexture(TextureRegistry.ImageTextureEntry entry, ImageReader reader) {
      this.entry = entry;
      this.reader = reader;
    }

    void release() {
      entry.release();
      reader.close();
    }
  }
}
