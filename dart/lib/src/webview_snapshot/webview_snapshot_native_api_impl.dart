import 'package:flutter/services.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_dto.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_native_api.dart';

/// Calls the native side over its channel. The names and arguments the channel
/// carries are written only here and in `WebViewSnapshotNativeApiChannel`, its
/// Kotlin and Swift counterpart.
class WebViewSnapshotNativeApiImpl implements WebViewSnapshotNativeApi {
  final MethodChannel _methodChannel = const MethodChannel(
    'novel_glide_renderer/webview_snapshot',
  );

  @override
  Future<void> waitForPaint({required int webViewIdentifier}) =>
      _methodChannel.invokeMethod<void>('waitForPaint', <String, int>{
        'webViewIdentifier': webViewIdentifier,
      });

  @override
  Future<WebViewSnapshotDto?> takeSnapshot({
    required int webViewIdentifier,
  }) async {
    final Map<Object?, Object?>? snapshot = await _methodChannel
        .invokeMethod<Map<Object?, Object?>>('takeSnapshot', <String, int>{
          'webViewIdentifier': webViewIdentifier,
        });
    return snapshot == null ? null : WebViewSnapshotDto.fromMap(snapshot);
  }

  @override
  Future<void> releaseSnapshot({required int textureId}) =>
      _methodChannel.invokeMethod<void>('releaseSnapshot', <String, int>{
        'textureId': textureId,
      });
}
