import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/features/wide_content/data/data_transfer_objects/wide_content_click_dto.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_entity.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/repositories/wide_content_repository.dart';

class WideContentRepositoryImpl implements WideContentRepository {
  WideContentRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  void setOpenLabels({required String formula, required String table}) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'setWideContentOpenLabels',
        data: <String, String>{'formula': formula, 'table': table},
      ),
    );
  }

  @override
  Stream<WideContentEntity> get onWideContentClick => _dataSource
      .watchPayload('wideContentClick')
      .expand((Map<String, dynamic> data) {
        final WideContentEntity? content = WideContentClickDto.fromJson(
          data,
        ).toDomain();
        return <WideContentEntity>[?content];
      })
      .skipMalformed();
}
