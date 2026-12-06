import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/ios_webview_scroll_lock/ios_webview_scroll_lock_data_source.dart';

class IosWebViewScrollLockDataSourceImpl
    implements IosWebViewScrollLockDataSource {
  static const String _channelName = 'novel_glide_renderer/webview_scroll_lock';

  final MethodChannel _methodChannel = const MethodChannel(_channelName);

  @override
  Future<void> disableScroll({required int webViewIdentifier}) async {
    switch (defaultTargetPlatform) {
      case TargetPlatform.iOS:
        break;
      // Only WKWebView puts a native scroll view between the page and the
      // finger, so nowhere else has anything to turn off.
      case TargetPlatform.android ||
          TargetPlatform.fuchsia ||
          TargetPlatform.linux ||
          TargetPlatform.macOS ||
          TargetPlatform.windows:
        return;
    }

    // Best-effort. A failure leaves the WebView scrollable, which only matters
    // while the keyboard is up: swipes then scroll the page instead of turning
    // it, and closing the keyboard ends it. That is not worth failing the
    // reader open over, so every failure is logged and the open goes on.
    try {
      await _methodChannel
          .invokeMethod<void>('disableScroll', <String, int>{
            'identifier': webViewIdentifier,
          })
          .timeout(const Duration(seconds: 2));
    } on PlatformException catch (e, st) {
      LogSystem.warning(
        'WKWebView disableScroll failed',
        error: e,
        stackTrace: st,
      );
    } on MissingPluginException catch (e, st) {
      LogSystem.warning(
        'WKWebView disableScroll channel missing',
        error: e,
        stackTrace: st,
      );
    } on TimeoutException catch (e, st) {
      LogSystem.warning(
        'WKWebView disableScroll timed out',
        error: e,
        stackTrace: st,
      );
    }
  }
}
