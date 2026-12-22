import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/ios_webview_snapshot/ios_webview_snapshot_data_source.dart';

class IosWebViewSnapshotDataSourceImpl implements IosWebViewSnapshotDataSource {
  static const String _channelName = 'novel_glide_renderer/webview_snapshot';

  final MethodChannel _methodChannel = const MethodChannel(_channelName);

  @override
  Future<Uint8List?> takeSnapshot({required int webViewIdentifier}) async {
    switch (defaultTargetPlatform) {
      case TargetPlatform.iOS:
        break;
      // Only iOS composites the WKWebView as a native platform view outside
      // the Flutter layer; everywhere else captures via
      // RepaintBoundary.toImage(), so the channel has nothing to answer.
      case TargetPlatform.android ||
          TargetPlatform.fuchsia ||
          TargetPlatform.linux ||
          TargetPlatform.macOS ||
          TargetPlatform.windows:
        return null;
    }

    // Best-effort capture. A native failure surfaces as a PlatformException;
    // the timeout bounds a hung WebContent-process round-trip as a
    // TimeoutException. Both are logged and swallowed to null — the page-turn
    // animator falls back to its last warm frame, so a missed snapshot costs
    // one animation frame, never lost data.
    try {
      return await _methodChannel
          .invokeMethod<Uint8List>('takeSnapshot', <String, int>{
            'identifier': webViewIdentifier,
          })
          .timeout(const Duration(seconds: 2));
    } on PlatformException catch (e, st) {
      LogSystem.warning(
        'WKWebView takeSnapshot failed',
        error: e,
        stackTrace: st,
      );
      return null;
    } on MissingPluginException catch (e, st) {
      // Native handler not registered (e.g. registration failed this launch);
      // degrade to the warm-frame fallback rather than surfacing to the zone
      // handler — matches the IosBackupExclusion sibling's handling.
      LogSystem.warning(
        'WKWebView takeSnapshot channel missing',
        error: e,
        stackTrace: st,
      );
      return null;
    } on TimeoutException catch (e, st) {
      LogSystem.warning(
        'WKWebView takeSnapshot timed out',
        error: e,
        stackTrace: st,
      );
      return null;
    }
  }
}
