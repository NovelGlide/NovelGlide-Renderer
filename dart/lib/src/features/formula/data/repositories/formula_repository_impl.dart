import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/formula/domain/repositories/formula_repository.dart';

class FormulaRepositoryImpl implements FormulaRepository {
  FormulaRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  set errorText(String text) {
    _dataSource.send(
      BridgeMessageDto(route: 'setFormulaErrorText', data: text),
    );
  }
}
