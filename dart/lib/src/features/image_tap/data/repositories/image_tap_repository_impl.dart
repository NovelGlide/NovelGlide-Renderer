import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/features/image_tap/domain/repositories/image_tap_repository.dart';

class ImageTapRepositoryImpl implements ImageTapRepository {
  ImageTapRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  Stream<String> get onImageClick => _dataSource
      .watchPayload('imageClick')
      .expand((Map<String, dynamic> data) {
        final String? src = data['src'] as String?;
        return <String>[?src];
      })
      .skipMalformed();
}
