import 'dart:ui';

import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_color_css_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/features/text_style/domain/repositories/text_style_repository.dart';

class TextStyleRepositoryImpl implements TextStyleRepository {
  TextStyleRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  set fontColor(int argb) {
    _dataSource.send(
      BridgeMessageDto(route: 'setFontColor', data: Color(argb).toCssRgba()),
    );
  }

  @override
  set fontSize(double fontSize) {
    _dataSource.send(BridgeMessageDto(route: 'setFontSize', data: fontSize));
  }

  @override
  set lineHeightScale(double lineHeightScale) {
    _dataSource.send(
      BridgeMessageDto(route: 'setLineHeightScale', data: lineHeightScale),
    );
  }

  @override
  Stream<double> get onSetMinLineHeightScale => _dataSource
      .watchPayload('setMinLineHeightScale')
      .map(
        (Map<String, dynamic> data) =>
            (data['minLineHeightScale'] as num).toDouble(),
      )
      .skipMalformed();

  @override
  set justified(bool justified) {
    _dataSource.send(BridgeMessageDto(route: 'setJustified', data: justified));
  }
}
