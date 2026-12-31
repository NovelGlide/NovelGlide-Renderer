import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/wide_content/data/data_transfer_objects/wide_content_kind_converter.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_entity.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_kind_enum.dart';

part 'wide_content_click_dto.freezed.dart';
part 'wide_content_click_dto.g.dart';

/// Wire shape of the WebView bridge's `wideContentClick` message.
@freezed
abstract class WideContentClickDto with _$WideContentClickDto {
  const factory WideContentClickDto({
    /// Null when the message names no kind this package knows.
    @WideContentKindConverter() required WideContentKindEnum? kind,
    required String markup,
  }) = _WideContentClickDto;

  const WideContentClickDto._();

  factory WideContentClickDto.fromJson(Map<String, dynamic> json) =>
      _$WideContentClickDtoFromJson(json);

  /// Null when [kind] is one this package doesn't know, which an app couldn't
  /// show either.
  WideContentEntity? toDomain() => switch (kind) {
    null => null,
    final WideContentKindEnum kind => WideContentEntity(
      kind: kind,
      markup: markup,
    ),
  };
}
