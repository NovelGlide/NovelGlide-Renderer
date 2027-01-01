import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/data/data_transfer_objects/screen_reader_pages_dto.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_page_entity.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/repositories/screen_reader_repository.dart';

class ScreenReaderRepositoryImpl implements ScreenReaderRepository {
  ScreenReaderRepositoryImpl(this._dataSource) {
    // Ends with the bridge, which closes its stream.
    _dataSource.watchSignal('channelReady').listen((_) {
      _isPageReady = true;
      if (_isOn) {
        _sendOn();
      }
    });
  }

  final BridgeWebViewDataSource _dataSource;

  bool _isOn = false;

  /// Whether the page can hear of it yet; until then it is told once it can.
  bool _isPageReady = false;

  @override
  void setScreenReaderOn({required bool isOn}) {
    if (_isOn == isOn) {
      return;
    }
    _isOn = isOn;
    if (_isPageReady) {
      _sendOn();
    }
  }

  void _sendOn() => _dataSource.send(
    BridgeMessageDto(
      route: 'setScreenReaderOn',
      data: <String, bool>{'isOn': _isOn},
    ),
  );

  @override
  void press(String key) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'pressScreenReaderPiece',
        data: <String, String>{'key': key},
      ),
    );
  }

  @override
  Stream<List<ScreenReaderPageEntity>> get onPagesChanged => _dataSource
      .watchPayload('screenReaderPages')
      .map(
        (Map<String, dynamic> data) =>
            ScreenReaderPagesDto.fromJson(data).toDomain(),
      )
      .skipMalformed();
}
