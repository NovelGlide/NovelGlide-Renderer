import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/core/ios_web_view_settings/data/data_sources/ios_web_view_settings_data_source.dart';

class IosWebViewSettingsDataSourceImpl implements IosWebViewSettingsDataSource {
  static const String _scrollLockChannelName =
      'novel_glide_renderer/webview_scroll_lock';
  static const String _selectionMenuChannelName =
      'novel_glide_renderer/webview_selection_menu';
  static const Duration _replyTimeout = Duration(seconds: 2);

  final MethodChannel _scrollLockChannel = const MethodChannel(
    _scrollLockChannelName,
  );
  final MethodChannel _selectionMenuChannel = const MethodChannel(
    _selectionMenuChannelName,
  );

  // A failure leaves the WebView scrollable, which only matters while the
  // keyboard is up: swipes then scroll the page instead of turning it, and
  // closing the keyboard ends it.
  @override
  Future<void> disableScroll({required int webViewIdentifier}) =>
      _invokeOnWebView(_scrollLockChannel, 'disableScroll', webViewIdentifier);

  // A failure leaves one useless item in the menu.
  @override
  Future<void> hideCopyLinkWithHighlight({required int webViewIdentifier}) =>
      _invokeOnWebView(
        _selectionMenuChannel,
        'hideCopyLinkWithHighlight',
        webViewIdentifier,
      );

  /// Asks the native side of [channel] to run [method] on one WKWebView; does
  /// nothing off iOS.
  ///
  /// Best-effort: no setting here is worth failing the reader open over, so
  /// every failure is logged and the open goes on. A log's error says which
  /// setting it was: by its code, its channel or, timed out, by [method].
  Future<void> _invokeOnWebView(
    MethodChannel channel,
    String method,
    int webViewIdentifier,
  ) async {
    switch (defaultTargetPlatform) {
      case TargetPlatform.iOS:
        break;
      case TargetPlatform.android ||
          TargetPlatform.fuchsia ||
          TargetPlatform.linux ||
          TargetPlatform.macOS ||
          TargetPlatform.windows:
        return;
    }

    try {
      await channel
          .invokeMethod<void>(method, <String, int>{
            'identifier': webViewIdentifier,
          })
          .timeout(
            _replyTimeout,
            onTimeout: () => throw TimeoutException(method, _replyTimeout),
          );
    } on PlatformException catch (e, st) {
      LogSystem.warning('WKWebView setting failed', error: e, stackTrace: st);
    } on MissingPluginException catch (e, st) {
      LogSystem.warning(
        'WKWebView setting channel missing',
        error: e,
        stackTrace: st,
      );
    } on TimeoutException catch (e, st) {
      LogSystem.warning(
        'WKWebView setting timed out',
        error: e,
        stackTrace: st,
      );
    }
  }
}
