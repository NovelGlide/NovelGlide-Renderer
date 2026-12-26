import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_data_source.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_method_enum.dart';

class WebViewSnapshotDataSourceImpl implements WebViewSnapshotDataSource {
  static const String _channelName = 'novel_glide_renderer/webview_snapshot';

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
      _invoke<void>(WebViewSnapshotMethodEnum.waitForPaint, <String, int>{
        'identifier': webViewIdentifier,
      }),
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
    final Map<Object?, Object?>? snapshot =
        await _invoke<Map<Object?, Object?>>(
          WebViewSnapshotMethodEnum.takeSnapshot,
          <String, int>{'identifier': webViewIdentifier},
        );
    return switch (snapshot) {
      null => null,
      {'png': final Uint8List png} => await _decodePng(png),
      {
        'textureId': final int textureId,
        'width': final int width,
        'height': final int height,
      } =>
        await _drawTexture(textureId, width, height),
      _ => await _decodePixels(snapshot),
    };
  }

  /// What iOS answers with.
  Future<ui.Image> _decodePng(Uint8List png) async {
    final ui.Codec codec = await ui.instantiateImageCodec(png);
    final ui.FrameInfo frame = await codec.getNextFrame();
    codec.dispose();
    return frame.image;
  }

  /// What Android answers with: the picture never leaves the GPU. The texture
  /// is given back once it is drawn into an image of our own.
  Future<ui.Image> _drawTexture(int textureId, int width, int height) async {
    final ui.SceneBuilder builder = ui.SceneBuilder()
      ..addTexture(
        textureId,
        width: width.toDouble(),
        height: height.toDouble(),
        filterQuality: ui.FilterQuality.none,
      );
    final ui.Scene scene = builder.build();
    try {
      return await scene.toImage(width, height);
    } finally {
      scene.dispose();
      unawaited(_releaseTexture(textureId));
    }
  }

  Future<void> _releaseTexture(int textureId) => _invoke<void>(
    WebViewSnapshotMethodEnum.releaseSnapshot,
    <String, int>{'textureId': textureId},
  );

  /// Gives back the texture of a picture that lands after its caller gave up:
  /// nothing else would, and each holds a full screen of memory.
  Future<void> _releaseLateTexture(Future<Object?> lateAnswer) async {
    try {
      if (await lateAnswer case {'textureId': final int textureId}) {
        await _releaseTexture(textureId);
      }
    } on PlatformException catch (e, st) {
      LogSystem.warning('Late WebView answer failed', error: e, stackTrace: st);
    }
  }

  /// What Android before 13 answers with.
  Future<ui.Image> _decodePixels(Map<Object?, Object?> snapshot) {
    final Completer<ui.Image> imageCompleter = Completer<ui.Image>();
    ui.decodeImageFromPixels(
      snapshot['pixels']! as Uint8List,
      snapshot['width']! as int,
      snapshot['height']! as int,
      ui.PixelFormat.rgba8888,
      imageCompleter.complete,
    );
    return imageCompleter.future;
  }

  /// Calls [method] on the native side; null when the native side fails, which is
  /// logged. A missed picture costs the page turn one stale frame, never data.
  Future<T?> _invoke<T>(
    WebViewSnapshotMethodEnum method,
    Map<String, int> arguments,
  ) async {
    final Future<T?> answer = _methodChannel.invokeMethod<T>(
      method.name,
      arguments,
    );
    try {
      return await answer.timeout(_hangTimeout);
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
      unawaited(_releaseLateTexture(answer));
      return null;
    }
  }
}
