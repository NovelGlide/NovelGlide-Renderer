package com.novelglide.renderer;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import io.flutter.plugin.common.BinaryMessenger;
import io.flutter.plugin.common.MethodCall;
import io.flutter.plugin.common.MethodChannel;
import java.util.HashMap;
import java.util.Map;

/**
 * Hands the calls of the Dart {@code WebViewSnapshotNativeApiImpl} on to a {@link
 * WebViewSnapshotNativeApi}, and its answers back. The names and arguments the channel carries are
 * written only here and there.
 */
final class WebViewSnapshotNativeApiChannel implements MethodChannel.MethodCallHandler {
  private final MethodChannel channel;
  private final WebViewSnapshotNativeApi nativeApi;

  WebViewSnapshotNativeApiChannel(
      @NonNull BinaryMessenger messenger, @NonNull WebViewSnapshotNativeApi nativeApi) {
    this.nativeApi = nativeApi;
    channel = new MethodChannel(messenger, "novel_glide_renderer/webview_snapshot");
    channel.setMethodCallHandler(this);
  }

  void dispose() {
    channel.setMethodCallHandler(null);
  }

  @Override
  public void onMethodCall(@NonNull MethodCall call, @NonNull MethodChannel.Result result) {
    switch (call.method) {
      case "waitForPaint":
        nativeApi.waitForPaint(
            readLong(call, "webViewIdentifier"),
            new ChannelAnswer<>(result, (Void nothing) -> null));
        break;
      case "takeSnapshot":
        nativeApi.takeSnapshot(
            readLong(call, "webViewIdentifier"),
            new ChannelAnswer<>(result, WebViewSnapshotNativeApiChannel::toMap));
        break;
      case "releaseSnapshot":
        nativeApi.releaseSnapshot(readLong(call, "textureId"));
        result.success(null);
        break;
      default:
        result.notImplemented();
    }
  }

  /** The channel answers with the exception when the argument is missing. */
  private static long readLong(MethodCall call, String name) {
    final Number value = call.argument(name);
    if (value == null) {
      throw new IllegalArgumentException(call.method + " requires an int '" + name + "' argument");
    }
    return value.longValue();
  }

  private static Map<String, Object> toMap(WebViewSnapshot snapshot) {
    final Map<String, Object> map = new HashMap<>();
    map.put("width", snapshot.width);
    map.put("height", snapshot.height);
    map.put("textureId", snapshot.textureId);
    map.put("pixels", snapshot.pixels);
    return map;
  }

  private interface Converter<T> {
    @Nullable
    Object convert(@NonNull T value);
  }

  private static final class ChannelAnswer<T> implements WebViewSnapshotNativeApi.Answer<T> {
    private final MethodChannel.Result result;
    private final Converter<T> converter;

    ChannelAnswer(MethodChannel.Result result, Converter<T> converter) {
      this.result = result;
      this.converter = converter;
    }

    @Override
    public void onSuccess(@Nullable T value) {
      result.success(value == null ? null : converter.convert(value));
    }

    @Override
    public void onFailure(@NonNull String code, @NonNull String message) {
      result.error(code, message, null);
    }
  }
}
