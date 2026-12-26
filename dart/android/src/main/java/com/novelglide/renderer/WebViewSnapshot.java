package com.novelglide.renderer;

import androidx.annotation.Nullable;

/** A picture of a WebView, in one of two forms: a texture, or its pixels before Android 13. */
final class WebViewSnapshot {
  final int width;
  final int height;
  @Nullable final Long textureId;
  @Nullable final byte[] pixels;

  private WebViewSnapshot(
      int width, int height, @Nullable Long textureId, @Nullable byte[] pixels) {
    this.width = width;
    this.height = height;
    this.textureId = textureId;
    this.pixels = pixels;
  }

  static WebViewSnapshot fromTexture(int width, int height, long textureId) {
    return new WebViewSnapshot(width, height, textureId, null);
  }

  /** [pixels] are RGBA bytes, row by row with nothing between the rows. */
  static WebViewSnapshot fromPixels(int width, int height, byte[] pixels) {
    return new WebViewSnapshot(width, height, null, pixels);
  }
}
