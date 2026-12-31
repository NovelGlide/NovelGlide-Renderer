import 'dart:ui';

import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_color_css_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/features/text_mark/data/data_transfer_objects/text_mark_repainted_pages_dto.dart';
import 'package:novel_glide_renderer/src/features/text_mark/domain/entities/text_mark_repainted_pages_entity.dart';
import 'package:novel_glide_renderer/src/features/text_mark/domain/repositories/text_mark_repository.dart';

class TextMarkRepositoryImpl implements TextMarkRepository {
  TextMarkRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  set pageColor(int argb) {
    _dataSource.send(
      BridgeMessageDto(route: 'setPageColor', data: Color(argb).toCssRgba()),
    );
  }

  @override
  set markOutlineColor(int argb) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'setMarkOutlineColor',
        data: Color(argb).toCssRgba(),
      ),
    );
  }

  @override
  Stream<TextMarkRepaintedPagesEntity?> get onPageMarksRepainted => _dataSource
      .onMessage
      .where(
        (BridgeMessageDto message) => message.route == 'pageMarksRepainted',
      )
      .map((BridgeMessageDto message) {
        final Object? data = message.data;
        return data is Map<String, dynamic>
            ? TextMarkRepaintedPagesDto.fromJson(data).toDomain()
            : null;
      })
      .skipMalformed();
}
