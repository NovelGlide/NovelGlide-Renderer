package com.novelglide.renderer;

import androidx.annotation.NonNull;
import io.flutter.embedding.engine.plugins.FlutterPlugin;

/** The Android side of the package: it reads the page straight from its WebView. */
public final class NovelGlideRendererPlugin implements FlutterPlugin {
  private WebViewPageModule pageModule;

  @Override
  public void onAttachedToEngine(@NonNull FlutterPluginBinding binding) {
    pageModule = new WebViewPageModule(binding);
  }

  @Override
  public void onDetachedFromEngine(@NonNull FlutterPluginBinding binding) {
    pageModule.dispose();
    pageModule = null;
  }
}
