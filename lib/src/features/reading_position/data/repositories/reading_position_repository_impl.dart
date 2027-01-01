import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/features/reading_position/data/data_transfer_objects/reading_position_layout_settled_dto.dart';
import 'package:novel_glide_renderer/src/features/reading_position/data/data_transfer_objects/reading_position_state_data_dto.dart';
import 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_state_entity.dart';
import 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_viewport_size_entity.dart';
import 'package:novel_glide_renderer/src/features/reading_position/domain/repositories/reading_position_repository.dart';

class ReadingPositionRepositoryImpl implements ReadingPositionRepository {
  ReadingPositionRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  Stream<ReadingPositionStateEntity> get onSetState => _dataSource
      .watchPayload('setState')
      .map(
        (Map<String, dynamic> data) =>
            ReadingPositionStateDataDto.fromJson(data).toDomain(),
      )
      .skipMalformed();

  @override
  Stream<bool> get onSetWritingMode => _dataSource
      .watchPayload('setWritingMode')
      .map(
        (Map<String, dynamic> data) => (data['isVerticalRl'] as bool?) ?? false,
      )
      .skipMalformed();

  @override
  Stream<String> get onNavigationLanded => _dataSource
      .watchPayload('navigationLanded')
      .expand((Map<String, dynamic> data) {
        final String? cfi = data['cfi'] as String?;
        return <String>[?cfi];
      })
      .skipMalformed();

  @override
  Stream<ReadingPositionViewportSizeEntity> get onLayoutSettled => _dataSource
      .watchPayload('layoutSettled')
      .map(
        (Map<String, dynamic> data) =>
            ReadingPositionLayoutSettledDto.fromJson(data).toDomain(),
      )
      .skipMalformed();
}
