import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/ios_webview_selection_menu/ios_webview_selection_menu_data_source.dart';

class IosWebViewSelectionMenuDataSourceImpl
    implements IosWebViewSelectionMenuDataSource {
  static const String _channelName =
      'novel_glide_renderer/webview_selection_menu';

  final MethodChannel _methodChannel = const MethodChannel(_channelName);

  @override
  Future<void> hideCopyLinkWithHighlight({
    required int webViewIdentifier,
  }) async {
    switch (defaultTargetPlatform) {
      case TargetPlatform.iOS:
        break;
      // Only WebKit adds the item, so nowhere else has anything to take out.
      case TargetPlatform.android ||
          TargetPlatform.fuchsia ||
          TargetPlatform.linux ||
          TargetPlatform.macOS ||
          TargetPlatform.windows:
        return;
    }

    // Best-effort. A failure leaves one useless item in the menu, which is not
    // worth failing the reader open over, so every failure is logged and the
    // open goes on.
    try {
      await _methodChannel
          .invokeMethod<void>('hideCopyLinkWithHighlight', <String, int>{
            'identifier': webViewIdentifier,
          })
          .timeout(const Duration(seconds: 2));
    } on PlatformException catch (e, st) {
      LogSystem.warning(
        'WKWebView hideCopyLinkWithHighlight failed',
        error: e,
        stackTrace: st,
      );
    } on MissingPluginException catch (e, st) {
      LogSystem.warning(
        'WKWebView hideCopyLinkWithHighlight channel missing',
        error: e,
        stackTrace: st,
      );
    } on TimeoutException catch (e, st) {
      LogSystem.warning(
        'WKWebView hideCopyLinkWithHighlight timed out',
        error: e,
        stackTrace: st,
      );
    }
  }
}
