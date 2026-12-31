import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/core/web_view_snapshot/data/data_sources/web_view_snapshot_data_source.dart';
import 'package:novel_glide_renderer/src/features/page_preload/data/data_transfer_objects/page_preload_shown_dto.dart';
import 'package:novel_glide_renderer/src/features/page_preload/domain/entities/page_preload_picture_entity.dart';
import 'package:novel_glide_renderer/src/features/page_preload/domain/repositories/page_preload_repository.dart';

class PagePreloadRepositoryImpl implements PagePreloadRepository {
  PagePreloadRepositoryImpl(this._dataSource, this._webViewSnapshotDataSource) {
    // The bridge ends these streams when the reader closes.
    _dataSource.onPageGone.listen(_onPageGone);
    _dataSource
        .watchPayload('preloadedPageShown')
        .listen(_onPreloadedPageReply);
    _dataSource
        .watchPayload('preloadedPageHidden')
        .listen(_onPreloadedPageReply);
  }

  final BridgeWebViewDataSource _dataSource;
  final WebViewSnapshotDataSource _webViewSnapshotDataSource;

  /// Completes once the picture being taken is there; null while none is. Only
  /// one is taken at a time: a page raised for one would be in the other.
  Completer<void>? _pictureEnd;

  /// Whether a [preloadPage] waits for its page to be shown, the time in
  /// which it can be called off.
  bool _isPreloadedPageAwaited = false;

  /// The `showPreloadedPage` and `hidePreloadedPage` requests without a reply yet, by
  /// request id. A reload of the page or the end of the reader answers them
  /// with null.
  final Map<String, Completer<Map<String, dynamic>?>> _preloadedPageRequests =
      <String, Completer<Map<String, dynamic>?>>{};

  int _preloadedPageRequestCount = 0;

  @override
  Future<ui.Image?> captureViewportSnapshot() async {
    if (_isPreloadedPageAwaited) {
      _isPreloadedPageAwaited = false;
      // Ends the renderer's wait for the page, so its answer comes at once.
      unawaited(_requestPreloadedPage('hidePreloadedPage'));
    }
    final Completer<void> end = await _startPicture();
    try {
      return await _takePicture();
    } finally {
      _endPicture(end);
    }
  }

  @override
  Future<PagePreloadPictureEntity?> preloadPage(int pageOffset) async {
    final Completer<void> end = await _startPicture();
    try {
      _isPreloadedPageAwaited = true;
      final Map<String, dynamic>? reply = await _requestPreloadedPage(
        'showPreloadedPage',
        <String, dynamic>{'pageOffset': pageOffset},
      );
      final bool isWanted = _isPreloadedPageAwaited;
      _isPreloadedPageAwaited = false;
      if (reply == null) {
        return null;
      }
      final PagePreloadShownDto shown = PagePreloadShownDto.fromJson(reply);
      final String? sectionCfi = shown.sectionCfi;
      final int? chapterCurrentPage = shown.chapterCurrentPage;
      if (sectionCfi == null || chapterCurrentPage == null) {
        return null;
      }
      final ui.Image? picture = await _takePreloadedPagePicture(
        isWanted: isWanted,
      );
      return picture == null
          ? null
          : PagePreloadPictureEntity(
              sectionCfi: sectionCfi,
              chapterCurrentPage: chapterCurrentPage,
              picture: picture,
            );
    } finally {
      _endPicture(end);
    }
  }

  /// Takes the picture of the preloaded page now shown, unless it was called off,
  /// and has the page put away again whatever comes of it.
  Future<ui.Image?> _takePreloadedPagePicture({required bool isWanted}) async {
    ui.Image? picture;
    try {
      picture = isWanted ? await _takePictureInSight() : null;
    } finally {
      await _requestPreloadedPage('hidePreloadedPage');
    }
    if (_dataSource.isDisposed) {
      picture?.dispose();
      return null;
    }
    return picture;
  }

  /// Takes a picture, or answers null once the app goes out of sight. The
  /// picture would wait until the app is back, and with it every page move,
  /// also one of read-aloud, which goes on in the background.
  Future<ui.Image?> _takePictureInSight() async {
    if (_isAppOutOfSight) {
      return null;
    }
    final Completer<ui.Image?> appLeft = Completer<ui.Image?>();
    final AppLifecycleListener lifecycleListener = AppLifecycleListener(
      onHide: () {
        if (!appLeft.isCompleted) {
          appLeft.complete(null);
        }
      },
    );
    try {
      return await Future.any(<Future<ui.Image?>>[
        _takePictureBefore(appLeft),
        appLeft.future,
      ]);
    } finally {
      lifecycleListener.dispose();
    }
  }

  /// The listener tells only of the app leaving, not that it has left.
  bool get _isAppOutOfSight => switch (WidgetsBinding.instance.lifecycleState) {
    AppLifecycleState.hidden ||
    AppLifecycleState.paused ||
    AppLifecycleState.detached => true,
    AppLifecycleState.resumed || AppLifecycleState.inactive || null => false,
  };

  /// Takes a picture, and releases one that comes after [end].
  Future<ui.Image?> _takePictureBefore(Completer<ui.Image?> end) async {
    final ui.Image? picture = await _takePicture();
    if (end.isCompleted) {
      picture?.dispose();
      return null;
    }
    return picture;
  }

  /// Sends a preloaded page request and answers its reply; null when the page or
  /// the reader goes before there is one.
  Future<Map<String, dynamic>?> _requestPreloadedPage(
    String route, [
    Map<String, dynamic> data = const <String, dynamic>{},
  ]) async {
    if (_dataSource.isDisposed) {
      return null;
    }
    _preloadedPageRequestCount++;
    final String requestId = '$_preloadedPageRequestCount';
    final Completer<Map<String, dynamic>?> reply =
        _preloadedPageRequests[requestId] = Completer<Map<String, dynamic>?>();
    _dataSource.send(
      BridgeMessageDto(
        route: route,
        data: <String, dynamic>{'requestId': requestId, ...data},
      ),
    );
    return reply.future;
  }

  void _onPreloadedPageReply(Map<String, dynamic> reply) {
    _preloadedPageRequests.remove(reply['requestId'])?.complete(reply);
  }

  void _onPageGone(void _) {
    for (final Completer<Map<String, dynamic>?> request
        in _preloadedPageRequests.values) {
      request.complete(null);
    }
    _preloadedPageRequests.clear();
  }

  /// Waits for the picture being taken, if any, and starts the next one, which
  /// [_endPicture] ends.
  Future<Completer<void>> _startPicture() async {
    while (_pictureEnd != null) {
      await _pictureEnd!.future;
    }
    return _pictureEnd = Completer<void>();
  }

  void _endPicture(Completer<void> end) {
    _pictureEnd = null;
    end.complete();
  }

  Future<ui.Image?> _takePicture() async {
    final int? webViewIdentifier = _dataSource.webViewIdentifier;
    if (webViewIdentifier == null) {
      return null;
    }
    final ui.Image? picture = await _webViewSnapshotDataSource.takeSnapshot(
      webViewIdentifier: webViewIdentifier,
    );
    if (_dataSource.isDisposed) {
      // The reader closed meanwhile: nobody is left to show it.
      picture?.dispose();
      return null;
    }
    return picture;
  }
}
