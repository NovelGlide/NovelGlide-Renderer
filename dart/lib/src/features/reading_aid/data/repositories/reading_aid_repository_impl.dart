import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_dto.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_book_script_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_language_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_zh_reading_mode_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/repositories/reading_aid_repository.dart';

class ReadingAidRepositoryImpl implements ReadingAidRepository {
  ReadingAidRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  void setReadingAid({
    required bool enabled,
    required ReadingAidZhReadingModeEnum zhReadingMode,
    required ReadingAidLanguageEnum language,
    required bool toneSandhi,
  }) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'setReadingAid',
        data: ReadingAidDto(
          enabled: enabled,
          zhReadingMode: zhReadingMode,
          language: language,
          toneSandhi: toneSandhi,
        ).toJson(),
      ),
    );
  }

  // An unrecognised or absent script maps to `unknown`, which the Dart gate
  // already treats as the safe Hanyu-Pinyin path.
  @override
  Stream<ReadingAidBookScriptEnum> get onSetBookScript => _dataSource
      .watchPayload('setBookScript')
      .map(
        (Map<String, dynamic> data) =>
            _parseBookScript(data['script'] as String?),
      )
      .skipMalformed();

  // Payload-less by contract: the renderer never forwards EPUB text on this
  // route (privacy F-1).
  @override
  Stream<void> get onReadingAidError =>
      _dataSource.watchSignal('onReadingAidError');

  static ReadingAidBookScriptEnum _parseBookScript(String? wire) {
    switch (wire) {
      case 'hant':
        return ReadingAidBookScriptEnum.hant;
      case 'hans':
        return ReadingAidBookScriptEnum.hans;
      default:
        return ReadingAidBookScriptEnum.unknown;
    }
  }
}
