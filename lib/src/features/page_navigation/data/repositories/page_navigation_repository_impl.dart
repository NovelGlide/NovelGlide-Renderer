import 'dart:async';

import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/page_navigation/domain/repositories/page_navigation_repository.dart';

class PageNavigationRepositoryImpl implements PageNavigationRepository {
  PageNavigationRepositoryImpl(this._dataSource) {
    // The renderer follows a tapped link by itself and tells of the start. The
    // bridge ends this stream when the reader closes.
    _dataSource
        .watchSignal('linkJumpStarted')
        .listen(
          (void _) => _notifyJumpStarted(),
          onDone: _jumpStartedController.close,
        );
  }

  final BridgeWebViewDataSource _dataSource;

  /// The starts of both kinds of jump: one [goTo] asks for, and one by a tapped
  /// link.
  final StreamController<void> _jumpStartedController =
      StreamController<void>.broadcast();

  @override
  Future<void> goTo({String? pageIdentifier, EpubCfiEntity? cfi}) async {
    _notifyJumpStarted();
    _dataSource.send(
      BridgeMessageDto(route: 'goto', data: cfi?.cfiString ?? pageIdentifier),
    );
  }

  @override
  Future<void> goToNextPage() async {
    _dataSource.send(const BridgeMessageDto(route: 'nextPage'));
  }

  @override
  Future<void> goToPreviousPage() async {
    _dataSource.send(const BridgeMessageDto(route: 'prevPage'));
  }

  @override
  void setPageTurning({required bool isTurning}) {
    _dataSource.send(
      BridgeMessageDto(route: isTurning ? 'pageTurnStarted' : 'pageTurnEnded'),
    );
  }

  @override
  Stream<void> get onNavigationFailed =>
      _dataSource.watchSignal('navigationFailed');

  @override
  Stream<void> get onJumpStarted => _jumpStartedController.stream;

  @override
  Stream<void> get onJumpEnded => _dataSource.watchSignal('jumpEnded');

  /// Tells [onJumpStarted] of a jump. For one [goTo] asks for, it comes before
  /// the message is sent, so the start always comes before the renderer's
  /// answer that the jump has ended.
  void _notifyJumpStarted() {
    // The reader can close before the jump is asked for.
    if (!_jumpStartedController.isClosed) {
      _jumpStartedController.add(null);
    }
  }
}
