import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/column_layout/data/data_transfer_objects/column_layout_spread_mode_dto.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/repositories/column_layout_repository.dart';

class ColumnLayoutRepositoryImpl implements ColumnLayoutRepository {
  ColumnLayoutRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  set spreadMode(ColumnLayoutSpreadModeEnum mode) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'setSpreadMode',
        data: ColumnLayoutSpreadModeDto(mode: mode).toJson(),
      ),
    );
  }

  @override
  set maxInlineSize(int pixels) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'setMaxInlineSize',
        data: <String, dynamic>{'pixels': pixels},
      ),
    );
  }
}
