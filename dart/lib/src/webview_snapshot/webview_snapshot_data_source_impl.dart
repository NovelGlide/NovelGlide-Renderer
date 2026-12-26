import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_data_source.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_dto.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_native_api.dart';

class WebViewSnapshotDataSourceImpl implements WebViewSnapshotDataSource {
  WebViewSnapshotDataSourceImpl(this._nativeApi);

  /// Bounds a native side that never answers. No drawing takes this long; it
  /// only keeps a hung WebView from holding up the reader.
  static const Duration _hangTimeout = Duration(seconds: 2);

  final WebViewSnapshotNativeApi _nativeApi;

  @override
  Future<void> waitForPaint({required int webViewIdentifier}) async {
    if (_isAppInSight) {
      await _waitUnlessHidden<void>(
        _nativeApi.waitForPaint(webViewIdentifier: webViewIdentifier),
      );
    }
  }

  @override
  Future<ui.Image?> takeSnapshot({required int webViewIdentifier}) async {
    await _waitUntilAppInSight();
    final Future<WebViewSnapshotDto?> answer = _nativeApi.takeSnapshot(
      webViewIdentifier: webViewIdentifier,
    );
    final (
      :bool isHidden,
      value: WebViewSnapshotDto? snapshot,
    ) = await _waitUnlessHidden<WebViewSnapshotDto>(
      answer,
      onAbandoned: () => unawaited(_releaseLateTexture(answer)),
    );
    return isHidden
        ? takeSnapshot(webViewIdentifier: webViewIdentifier)
        : _decodeSnapshot(snapshot);
  }

  /// Whether the app is where a WebView draws: out of sight it draws nothing,
  /// and may only answer once the app is back.
  bool get _isAppInSight {
    switch (WidgetsBinding.instance.lifecycleState) {
      case AppLifecycleState.hidden ||
          AppLifecycleState.paused ||
          AppLifecycleState.detached:
        return false;
      case AppLifecycleState.resumed || AppLifecycleState.inactive || null:
        return true;
    }
  }

  Future<void> _waitUntilAppInSight() async {
    if (_isAppInSight) {
      return;
    }

    final Completer<void> inSightCompleter = Completer<void>();
    final AppLifecycleListener lifecycleListener = AppLifecycleListener(
      onStateChange: (_) {
        if (_isAppInSight && !inSightCompleter.isCompleted) {
          inSightCompleter.complete();
        }
      },
    );
    await inSightCompleter.future;
    lifecycleListener.dispose();
  }

  /// What [answer] brings, or `isHidden` when the app leaves sight first.
  /// [onAbandoned] is called when nobody waits for the answer any more.
  Future<({bool isHidden, T? value})> _waitUnlessHidden<T>(
    Future<T?> answer, {
    void Function()? onAbandoned,
  }) async {
    final Completer<T?> hiddenCompleter = Completer<T?>();
    final AppLifecycleListener lifecycleListener = AppLifecycleListener(
      onHide: () {
        onAbandoned?.call();
        hiddenCompleter.complete();
      },
    );
    final T? value = await Future.any(<Future<T?>>[
      hiddenCompleter.future,
      _waitForAnswer<T>(
        answer,
        onTimeout: () {
          if (!hiddenCompleter.isCompleted) {
            onAbandoned?.call();
          }
        },
      ),
    ]);
    lifecycleListener.dispose();
    return (isHidden: hiddenCompleter.isCompleted, value: value);
  }

  Future<ui.Image?> _decodeSnapshot(WebViewSnapshotDto? snapshot) async =>
      switch (snapshot) {
        WebViewSnapshotDto(png: final Uint8List png) => await _decodePng(png),
        WebViewSnapshotDto(
          textureId: final int textureId,
          width: final int width,
          height: final int height,
        ) =>
          await _drawTexture(textureId, width, height),
        WebViewSnapshotDto(
          pixels: final Uint8List pixels,
          width: final int width,
          height: final int height,
        ) =>
          await _decodePixels(pixels, width, height),
        _ => null,
      };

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

  Future<void> _releaseTexture(int textureId) =>
      _waitForAnswer<void>(_nativeApi.releaseSnapshot(textureId: textureId));

  /// Gives back the texture of a picture that lands after its caller gave up:
  /// nothing else would, and each holds a full screen of memory.
  Future<void> _releaseLateTexture(
    Future<WebViewSnapshotDto?> lateAnswer,
  ) async {
    try {
      if (await lateAnswer case WebViewSnapshotDto(
        textureId: final int textureId,
      )) {
        await _releaseTexture(textureId);
      }
    } on PlatformException catch (e, st) {
      LogSystem.warning('Late WebView answer failed', error: e, stackTrace: st);
    }
  }

  /// What Android before 13 answers with.
  Future<ui.Image> _decodePixels(Uint8List pixels, int width, int height) {
    final Completer<ui.Image> imageCompleter = Completer<ui.Image>();
    ui.decodeImageFromPixels(
      pixels,
      width,
      height,
      ui.PixelFormat.rgba8888,
      imageCompleter.complete,
    );
    return imageCompleter.future;
  }

  /// What the native side answers; null when it fails or never does, which is
  /// logged. A missed picture costs the page turn one stale frame, never data.
  Future<T?> _waitForAnswer<T>(
    Future<T?> answer, {
    void Function()? onTimeout,
  }) async {
    try {
      return await answer.timeout(_hangTimeout);
    } on PlatformException catch (e, st) {
      LogSystem.warning('WebView failed to answer', error: e, stackTrace: st);
      return null;
    } on MissingPluginException catch (e, st) {
      LogSystem.warning('WebView channel missing', error: e, stackTrace: st);
      return null;
    } on TimeoutException catch (e, st) {
      LogSystem.warning('WebView answer timed out', error: e, stackTrace: st);
      onTimeout?.call();
      return null;
    }
  }
}
