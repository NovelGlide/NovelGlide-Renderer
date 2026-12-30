import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/core/web_view_snapshot/data/data_sources/web_view_snapshot_data_source.dart';

/// Asks the native side over its channel. The names and arguments the channel
/// carries are written only here and in `WebViewSnapshotMethodCallHandler`, its
/// Kotlin and Swift counterpart.
class WebViewSnapshotDataSourceImpl implements WebViewSnapshotDataSource {
  final MethodChannel _methodChannel = const MethodChannel(
    'novel_glide_renderer/webview_snapshot',
  );

  @override
  Future<ui.Image?> takeSnapshot({required int webViewIdentifier}) async {
    try {
      final Map<Object?, Object?>? snapshot = await _methodChannel
          .invokeMethod<Map<Object?, Object?>>('takeSnapshot', <String, int>{
            'webViewIdentifier': webViewIdentifier,
          });
      return await _decodeSnapshot(snapshot);
    } on PlatformException catch (e, st) {
      _logFailure(e, st);
    } on MissingPluginException catch (e, st) {
      _logFailure(e, st);
    } on FormatException catch (e, st) {
      _logFailure(e, st);
    }
    // The caller goes on without a picture, and may ask for another.
    return null;
  }

  void _logFailure(Exception error, StackTrace stackTrace) => LogSystem.warning(
    'WebView snapshot failed',
    error: error,
    stackTrace: stackTrace,
  );

  Future<ui.Image> _decodeSnapshot(Map<Object?, Object?>? snapshot) async =>
      switch (snapshot) {
        {'png': final Uint8List png} => await _decodePng(png),
        {
          'pixels': final Uint8List pixels,
          'width': final int width,
          'height': final int height,
        } =>
          await _decodePixels(pixels, width, height),
        _ => throw const FormatException('Unknown WebView snapshot'),
      };

  /// What iOS answers with.
  Future<ui.Image> _decodePng(Uint8List png) async {
    final ui.Codec codec = await ui.instantiateImageCodec(png);
    final ui.FrameInfo frame = await codec.getNextFrame();
    codec.dispose();
    return frame.image;
  }

  /// What Android answers with.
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
}
