package com.novelglide.renderer;

import android.webkit.WebView;
import androidx.annotation.NonNull;
import io.flutter.embedding.engine.FlutterEngine;
import io.flutter.embedding.engine.plugins.FlutterPlugin.FlutterPluginBinding;
import io.flutter.plugin.common.MethodCall;
import io.flutter.plugin.common.MethodChannel;
import io.flutter.plugins.webviewflutter.WebViewFlutterAndroidExternalApi;

/**
 * Answers the {@code novel_glide_renderer/webview_page} channel: {@code waitForPaint}
 * once what the page holds now is ready to be drawn, and {@code takeSnapshot} at once with a
 * picture of what the WebView draws.
 *
 * <p>The wait asks the WebView itself, through {@link WebView#postVisualStateCallback}. Counting
 * frames, in the page or in Flutter, can't tell: the page, the WebView and Flutter each draw on a
 * clock of their own, so a counted frame may still hold the page before.
 */
final class WebViewPageModule implements MethodChannel.MethodCallHandler {
  private static final String CHANNEL_NAME = "novel_glide_renderer/webview_page";

  private final FlutterEngine engine;
  private final MethodChannel channel;
  private final WebViewSnapshotter snapshotter = new WebViewSnapshotter();
  private long lastRequestId = 0;

  @SuppressWarnings("deprecation") // webview_flutter's external API asks for the engine.
  WebViewPageModule(@NonNull FlutterPluginBinding binding) {
    engine = binding.getFlutterEngine();
    channel = new MethodChannel(binding.getBinaryMessenger(), CHANNEL_NAME);
    channel.setMethodCallHandler(this);
  }

  void dispose() {
    channel.setMethodCallHandler(null);
    snapshotter.dispose();
  }

  @Override
  public void onMethodCall(@NonNull MethodCall call, @NonNull MethodChannel.Result result) {
    final boolean isSnapshot = call.method.equals("takeSnapshot");
    if (!isSnapshot && !call.method.equals("waitForPaint")) {
      result.notImplemented();
      return;
    }
    final Number identifier = call.argument("identifier");
    if (identifier == null) {
      result.error("PAGE_BAD_ARGS", call.method + " requires an int 'identifier' argument", null);
      return;
    }
    final WebView webView =
        WebViewFlutterAndroidExternalApi.getWebView(engine, identifier.longValue());
    if (webView == null) {
      result.error("PAGE_NO_WEBVIEW", "no WebView for the given identifier", null);
      return;
    }

    if (isSnapshot) {
      snapshotter.takeSnapshot(webView, result);
    } else {
      waitForPaint(webView, result);
    }
  }

  private void waitForPaint(WebView webView, MethodChannel.Result result) {
    final long tempStart = System.nanoTime(); // TEMP
    webView.postVisualStateCallback(
        ++lastRequestId,
        new WebView.VisualStateCallback() {
          @Override
          public void onComplete(long requestId) {
            android.util.Log.i("NGSnapshot", "paintWaitUs=" + (System.nanoTime() - tempStart) / 1000); // TEMP
            // From here on, the WebView's next draw shows the state asked about.
            result.success(null);
          }
        });
  }
}
