import 'dart:ui';

import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_color_css_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/data_transfer_objects/lookup_highlight_extent_dto.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/data_transfer_objects/lookup_word_tapped_data_dto.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_tapped_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/repositories/lookup_repository.dart';

class LookupRepositoryImpl implements LookupRepository {
  LookupRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  set lookupHighlightColor(int argb) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'setLookupHighlightColor',
        data: Color(argb).toCssRgba(),
      ),
    );
  }

  @override
  void setLookupHighlightExtent({
    required EpubCfiEntity cfi,
    int wordsBefore = 0,
    int wordsAfter = 0,
    bool isCompound = false,
    int? innerWordIndex,
  }) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'setLookupHighlightExtent',
        data: LookupHighlightExtentDto(
          cfi: cfi.cfiString,
          wordsBefore: wordsBefore,
          wordsAfter: wordsAfter,
          isCompound: isCompound,
          innerWordIndex: innerWordIndex,
        ).toJson(),
      ),
    );
  }

  @override
  void clearLookupHighlight() {
    _dataSource.send(const BridgeMessageDto(route: 'clearLookupHighlight'));
  }

  @override
  void lookUpAgain() {
    _dataSource.send(const BridgeMessageDto(route: 'lookUpAgain'));
  }

  @override
  Stream<LookupWordTappedEntity> get onWordTapped => _dataSource
      .watchPayload('onWordTapped')
      .expand(_parseWordTapped)
      .skipMalformed();

  @override
  Stream<void> get onLookupDismissRequested =>
      _dataSource.watchSignal('onLookupDismissRequested');

  /// The tapped word, or none when it names no language this build knows.
  Iterable<LookupWordTappedEntity> _parseWordTapped(Map<String, dynamic> data) {
    final LookupWordTappedEntity? word = LookupWordTappedDataDto.fromJson(
      data,
    ).toDomain();
    if (word == null) {
      // A renderer out of step with the Dart side. Looking the word up in
      // another language's dictionary would show the reader a wrong entry.
      LogSystem.warning('Reader: a tapped word named no known language');
      return const <LookupWordTappedEntity>[];
    }
    return <LookupWordTappedEntity>[word];
  }
}
