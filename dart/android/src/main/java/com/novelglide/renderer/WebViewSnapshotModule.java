package com.novelglide.renderer;

import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import io.flutter.embedding.engine.plugins.FlutterPlugin.FlutterPluginBinding;
import io.flutter.plugins.webviewflutter.WebViewFlutterAndroidExternalApi;

/**
 * Tells when a WebView is ready to draw its page, and takes pictures of it.
 *
 * <p>The wait asks the WebView itself, through {@link WebView#postVisualStateCallback}. Counting
 * frames, in the page or in Flutter, can't tell: the page, the WebView and Flutter each draw on a
 * clock of their own, so a counted frame may still hold the page before.
 */
final class WebViewSnapshotModule implements WebViewSnapshotNativeApi {
  private final FlutterPluginBinding binding;
  private final WebViewSnapshotter snapshotter;
  private long lastRequestId = 0;

  WebViewSnapshotModule(@NonNull FlutterPluginBinding binding) {
    this.binding = binding;
    snapshotter = new WebViewSnapshotter(binding.getTextureRegistry());
  }

  void dispose() {
    snapshotter.dispose();
  }

  @Override
  public void waitForPaint(long webViewIdentifier, @NonNull Answer<Void> answer) {
    final WebView webView = findWebView(webViewIdentifier, answer);
    if (webView == null) {
      return;
    }
    webView.postVisualStateCallback(
        ++lastRequestId,
        new WebView.VisualStateCallback() {
          @Override
          public void onComplete(long requestId) {
            // From here on, the WebView's next draw shows the state asked about.
            answer.onSuccess(null);
          }
        });
  }

  @Override
  public void takeSnapshot(long webViewIdentifier, @NonNull Answer<WebViewSnapshot> answer) {
    final WebView webView = findWebView(webViewIdentifier, answer);
    if (webView != null) {
      snapshotter.takeSnapshot(webView, answer);
    }
  }

  @Override
  public void releaseSnapshot(long textureId) {
    snapshotter.releaseTexture(textureId);
  }

  /** The WebView of [webViewIdentifier]; null once [answer] was told there is none. */
  @Nullable
  private WebView findWebView(long webViewIdentifier, Answer<?> answer) {
    final WebView webView = WebViewFlutterAndroidExternalApi.getWebView(binding, webViewIdentifier);
    if (webView == null) {
      answer.onFailure("SNAPSHOT_NO_WEBVIEW", "no WebView for the given identifier");
    }
    return webView;
  }
}
