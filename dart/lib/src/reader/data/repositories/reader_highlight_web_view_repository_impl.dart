import 'dart:ui';

import 'package:novel_glide_renderer/src/reader/data/data_sources/reader_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_highlight_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/extensions/reader_color_css_extension.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_highlight_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_highlight_repository.dart';

class ReaderHighlightWebViewRepositoryImpl
    implements ReaderHighlightRepository {
  ReaderHighlightWebViewRepositoryImpl(this._dataSource);

  final ReaderWebViewDataSource _dataSource;

  @override
  void loadHighlights(List<ReaderHighlightEntity> highlights) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'loadHighlights',
        data: <String, dynamic>{
          'highlights': <Map<String, dynamic>>[
            for (final ReaderHighlightEntity highlight in highlights)
              ReaderHighlightDto.fromDomain(highlight).toJson(),
          ],
        },
      ),
    );
  }

  @override
  void addHighlight(ReaderHighlightEntity highlight) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'addHighlight',
        data: ReaderHighlightDto.fromDomain(highlight).toJson(),
      ),
    );
  }

  @override
  void removeHighlight(String id) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'removeHighlight',
        data: <String, dynamic>{'id': id},
      ),
    );
  }

  @override
  void updateHighlight(ReaderHighlightEntity highlight) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'updateHighlight',
        data: ReaderHighlightDto.fromDomain(highlight).toJson(),
      ),
    );
  }

  @override
  void setHighlightEditing({required bool isEditing}) {
    _dataSource.send(
      ReaderWebMessageDto(route: 'setHighlightEditing', data: isEditing),
    );
  }

  @override
  void pickHighlight(String id) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'pickHighlight',
        data: <String, dynamic>{'id': id},
      ),
    );
  }

  @override
  void clearPickedHighlight() {
    _dataSource.send(const ReaderWebMessageDto(route: 'clearPickedHighlight'));
  }

  @override
  set markOutlineColor(int argb) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'setMarkOutlineColor',
        data: Color(argb).toCssRgba(),
      ),
    );
  }

  @override
  Stream<String> get onHighlightTapped => _dataSource.onHighlightTapped;

  @override
  Stream<void> get onTappedOutsideHighlights =>
      _dataSource.onTappedOutsideHighlights;
}
