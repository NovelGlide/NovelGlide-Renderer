import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/features/highlight/data/data_transfer_objects/highlight_dto.dart';
import 'package:novel_glide_renderer/src/features/highlight/data/data_transfer_objects/highlight_text_selection_data_dto.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_entity.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_text_selection_entity.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/repositories/highlight_repository.dart';

class HighlightRepositoryImpl implements HighlightRepository {
  HighlightRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  void loadHighlights(List<HighlightEntity> highlights) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'loadHighlights',
        data: <String, dynamic>{
          'highlights': <Map<String, dynamic>>[
            for (final HighlightEntity highlight in highlights)
              HighlightDto.fromDomain(highlight).toJson(),
          ],
        },
      ),
    );
  }

  @override
  void addHighlight(HighlightEntity highlight) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'addHighlight',
        data: HighlightDto.fromDomain(highlight).toJson(),
      ),
    );
  }

  @override
  void removeHighlight(String id) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'removeHighlight',
        data: <String, dynamic>{'id': id},
      ),
    );
  }

  @override
  void updateHighlight(HighlightEntity highlight) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'updateHighlight',
        data: HighlightDto.fromDomain(highlight).toJson(),
      ),
    );
  }

  @override
  void setHighlightEditing({required bool isEditing}) {
    _dataSource.send(
      BridgeMessageDto(route: 'setHighlightEditing', data: isEditing),
    );
  }

  @override
  void pickHighlight(String id) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'pickHighlight',
        data: <String, dynamic>{'id': id},
      ),
    );
  }

  @override
  void clearPickedHighlight() {
    _dataSource.send(const BridgeMessageDto(route: 'clearPickedHighlight'));
  }

  @override
  Stream<String> get onHighlightTapped => _dataSource
      .watchPayload('onHighlightTapped')
      .expand((Map<String, dynamic> data) {
        final String? id = data['id'] as String?;
        return <String>[?id];
      })
      .skipMalformed();

  @override
  Stream<void> get onTappedOutsideHighlights =>
      _dataSource.watchSignal('onTappedOutsideHighlights');

  @override
  void clearSelection() {
    _dataSource.send(const BridgeMessageDto(route: 'clearSelection'));
  }

  @override
  Stream<HighlightTextSelectionEntity> get onTextSelected => _dataSource
      .watchPayload('onTextSelected')
      .map(
        (Map<String, dynamic> data) =>
            HighlightTextSelectionDataDto.fromJson(data).toDomain(),
      )
      .skipMalformed();

  @override
  Stream<void> get onSelectionDismissed =>
      _dataSource.watchSignal('onSelectionDismissed');
}
