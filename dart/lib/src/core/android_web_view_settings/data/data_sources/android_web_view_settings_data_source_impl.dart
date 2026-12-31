import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/core/android_web_view_settings/data/data_sources/android_web_view_settings_data_source.dart';

class AndroidWebViewSettingsDataSourceImpl
    implements AndroidWebViewSettingsDataSource {
  static const Duration _replyTimeout = Duration(seconds: 2);

  final MethodChannel _fontSizeChannel = const MethodChannel(
    'novel_glide_renderer/webview_font_size',
  );

  // Best-effort: a failure leaves the widest tables running off the page, which
  // isn't worth failing the reader open over.
  @override
  Future<void> removeMinimumFontSize({required int webViewIdentifier}) async {
    if (defaultTargetPlatform != TargetPlatform.android) {
      return;
    }

    try {
      await _fontSizeChannel
          .invokeMethod<void>('removeMinimumFontSize', <String, int>{
            'webViewIdentifier': webViewIdentifier,
          })
          .timeout(_replyTimeout);
    } on PlatformException catch (e, st) {
      LogSystem.warning(
        'WebView font size setting failed',
        error: e,
        stackTrace: st,
      );
    } on MissingPluginException catch (e, st) {
      LogSystem.warning(
        'WebView font size channel missing',
        error: e,
        stackTrace: st,
      );
    } on TimeoutException catch (e, st) {
      LogSystem.warning(
        'WebView font size setting timed out',
        error: e,
        stackTrace: st,
      );
    }
  }
}
