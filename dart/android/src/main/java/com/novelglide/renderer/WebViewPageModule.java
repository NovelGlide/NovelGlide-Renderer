package com.novelglide.renderer;

import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import io.flutter.embedding.engine.FlutterEngine;
import io.flutter.embedding.engine.plugins.FlutterPlugin.FlutterPluginBinding;
import io.flutter.plugin.common.MethodCall;
import io.flutter.plugin.common.MethodChannel;
import io.flutter.plugins.webviewflutter.WebViewFlutterAndroidExternalApi;

/**
 * Answers the {@code novel_glide_renderer/webview_page} channel: {@code waitForPaint}
 * once what the page holds now is ready to be drawn, and {@code takeSnapshot} at once with a
 * picture of what the WebView draws, which {@code releaseSnapshot} gives back when it is a texture.
 *
 * <p>The wait asks the WebView itself, through {@link WebView#postVisualStateCallback}. Counting
 * frames, in the page or in Flutter, can't tell: the page, the WebView and Flutter each draw on a
 * clock of their own, so a counted frame may still hold the page before.
 */
final class WebViewPageModule implements MethodChannel.MethodCallHandler {
  private static final String CHANNEL_NAME = "novel_glide_renderer/webview_page";

  private final FlutterEngine engine;
  private final MethodChannel channel;
  private final WebViewSnapshotter snapshotter;
  private long lastRequestId = 0;

  @SuppressWarnings("deprecation") // webview_flutter's external API asks for the engine.
  WebViewPageModule(@NonNull FlutterPluginBinding binding) {
    engine = binding.getFlutterEngine();
    channel = new MethodChannel(binding.getBinaryMessenger(), CHANNEL_NAME);
    channel.setMethodCallHandler(this);
    snapshotter = new WebViewSnapshotter(binding.getTextureRegistry());
  }

  void dispose() {
    channel.setMethodCallHandler(null);
    snapshotter.dispose();
  }

  @Override
  public void onMethodCall(@NonNull MethodCall call, @NonNull MethodChannel.Result result) {
    switch (call.method) {
      case "waitForPaint":
        final WebView paintedWebView = findWebView(call, result);
        if (paintedWebView != null) {
          waitForPaint(paintedWebView, result);
        }
        break;
      case "takeSnapshot":
        final WebView pictureWebView = findWebView(call, result);
        if (pictureWebView != null) {
          snapshotter.takeSnapshot(pictureWebView, result);
        }
        break;
      case "releaseSnapshot":
        releaseSnapshot(call, result);
        break;
      default:
        result.notImplemented();
    }
  }

  private void releaseSnapshot(MethodCall call, MethodChannel.Result result) {
    final Number textureId = call.argument("textureId");
    if (textureId == null) {
      result.error("PAGE_BAD_ARGS", "releaseSnapshot requires an int 'textureId' argument", null);
      return;
    }
    snapshotter.releaseTexture(textureId.longValue());
    result.success(null);
  }

  /** The WebView [call] names; null once [result] was told there is none. */
  @Nullable
  private WebView findWebView(MethodCall call, MethodChannel.Result result) {
    final Number identifier = call.argument("identifier");
    if (identifier == null) {
      result.error("PAGE_BAD_ARGS", call.method + " requires an int 'identifier' argument", null);
      return null;
    }
    final WebView webView =
        WebViewFlutterAndroidExternalApi.getWebView(engine, identifier.longValue());
    if (webView == null) {
      result.error("PAGE_NO_WEBVIEW", "no WebView for the given identifier", null);
    }
    return webView;
  }

  private void waitForPaint(WebView webView, MethodChannel.Result result) {
    webView.postVisualStateCallback(
        ++lastRequestId,
        new WebView.VisualStateCallback() {
          @Override
          public void onComplete(long requestId) {
            // From here on, the WebView's next draw shows the state asked about.
            result.success(null);
          }
        });
  }
}
