import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/webview_page/webview_page_data_source.dart';
import 'package:novel_glide_renderer/src/webview_page/webview_page_method_enum.dart';

class WebViewPageDataSourceImpl implements WebViewPageDataSource {
  static const String _channelName = 'novel_glide_renderer/webview_page';

  /// Bounds a native side that never answers. No drawing takes this long; it
  /// only keeps a hung WebView from holding up the reader.
  static const Duration _hangTimeout = Duration(seconds: 2);

  final MethodChannel _methodChannel = const MethodChannel(_channelName);

  @override
  Future<void> waitForPaint({required int webViewIdentifier}) async {
    if (_isAppOutOfSight) {
      return;
    }

    final Completer<void> hiddenCompleter = Completer<void>();
    final AppLifecycleListener lifecycleListener = AppLifecycleListener(
      onHide: hiddenCompleter.complete,
    );
    await Future.any(<Future<void>>[
      hiddenCompleter.future,
      _invoke<void>(WebViewPageMethodEnum.waitForPaint, webViewIdentifier),
    ]);
    lifecycleListener.dispose();
  }

  bool get _isAppOutOfSight {
    switch (WidgetsBinding.instance.lifecycleState) {
      case AppLifecycleState.hidden ||
          AppLifecycleState.paused ||
          AppLifecycleState.detached:
        return true;
      case AppLifecycleState.resumed || AppLifecycleState.inactive || null:
        return false;
    }
  }

  @override
  Future<ui.Image?> takeSnapshot({required int webViewIdentifier}) async {
    final Stopwatch tempStopwatch = Stopwatch()..start(); // TEMP
    final Map<Object?, Object?>? snapshot =
        await _invoke<Map<Object?, Object?>>(
          WebViewPageMethodEnum.takeSnapshot,
          webViewIdentifier,
        );
    if (snapshot == null) {
      return null;
    }
    final int tempReceivedMs = tempStopwatch.elapsedMilliseconds; // TEMP

    // iOS answers with an encoded picture, Android with the bare pixels.
    final Uint8List? png = snapshot['png'] as Uint8List?;
    if (png != null) {
      final ui.Codec codec = await ui.instantiateImageCodec(png);
      final ui.FrameInfo frame = await codec.getNextFrame();
      codec.dispose();
      return frame.image;
    }
    final Completer<ui.Image> imageCompleter = Completer<ui.Image>();
    ui.decodeImageFromPixels(
      snapshot['pixels']! as Uint8List,
      snapshot['width']! as int,
      snapshot['height']! as int,
      ui.PixelFormat.rgba8888,
      imageCompleter.complete,
    );
    final ui.Image image = await imageCompleter.future;
    // TEMP
    LogSystem.debug(
      'NGSnapshot receivedMs=$tempReceivedMs '
      'decodedMs=${tempStopwatch.elapsedMilliseconds}',
    );
    return image;
  }

  /// Calls [method] on the WebView; null when the native side fails, which is
  /// logged. A missed picture costs the page turn one stale frame, never data.
  Future<T?> _invoke<T>(
    WebViewPageMethodEnum method,
    int webViewIdentifier,
  ) async {
    try {
      return await _methodChannel
          .invokeMethod<T>(method.name, <String, int>{
            'identifier': webViewIdentifier,
          })
          .timeout(_hangTimeout);
    } on PlatformException catch (e, st) {
      LogSystem.warning('WebView $method failed', error: e, stackTrace: st);
      return null;
    } on MissingPluginException catch (e, st) {
      LogSystem.warning(
        'WebView $method channel missing',
        error: e,
        stackTrace: st,
      );
      return null;
    } on TimeoutException catch (e, st) {
      LogSystem.warning('WebView $method timed out', error: e, stackTrace: st);
      return null;
    }
  }
}
