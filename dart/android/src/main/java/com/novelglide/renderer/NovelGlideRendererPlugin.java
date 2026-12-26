package com.novelglide.renderer;

import androidx.annotation.NonNull;
import io.flutter.embedding.engine.plugins.FlutterPlugin;

/** The Android side of the package: it reads the page straight from its WebView. */
public final class NovelGlideRendererPlugin implements FlutterPlugin {
  private WebViewSnapshotModule snapshotModule;
  private WebViewSnapshotNativeApiChannel snapshotChannel;

  @Override
  public void onAttachedToEngine(@NonNull FlutterPluginBinding binding) {
    snapshotModule = new WebViewSnapshotModule(binding);
    snapshotChannel =
        new WebViewSnapshotNativeApiChannel(binding.getBinaryMessenger(), snapshotModule);
  }

  @Override
  public void onDetachedFromEngine(@NonNull FlutterPluginBinding binding) {
    snapshotChannel.dispose();
    snapshotChannel = null;
    snapshotModule.dispose();
    snapshotModule = null;
  }
}
