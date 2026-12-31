import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/page_number/domain/repositories/page_number_repository.dart';

class PageNumberRepositoryImpl implements PageNumberRepository {
  PageNumberRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  set fontSize(double fontSize) {
    _dataSource.send(
      BridgeMessageDto(route: 'setPageNumberFontSize', data: fontSize),
    );
  }
}
