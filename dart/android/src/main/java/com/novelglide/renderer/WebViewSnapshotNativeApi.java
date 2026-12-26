package com.novelglide.renderer;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

/**
 * What the native side does for the Dart {@code WebViewSnapshotDataSource}. The Dart and Swift
 * interfaces of the same name have the same methods, one for one: change all three together.
 */
interface WebViewSnapshotNativeApi {
  /** Answers once what the page holds now is ready to be shown. */
  void waitForPaint(long webViewIdentifier, @NonNull Answer<Void> answer);

  /** Answers with a picture of what the WebView draws now, or with null when it has no size. */
  void takeSnapshot(long webViewIdentifier, @NonNull Answer<WebViewSnapshot> answer);

  /** Gives back the texture a picture came in. */
  void releaseSnapshot(long textureId);

  /** Takes the outcome of a call that ends later, once, on the main thread. */
  interface Answer<T> {
    void onSuccess(@Nullable T value);

    void onFailure(@NonNull String code, @NonNull String message);
  }
}
