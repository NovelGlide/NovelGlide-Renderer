import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/core/ruby/data/data_transfer_objects/ruby_run_dto.dart';
import 'package:novel_glide_renderer/src/features/footnote/domain/entities/footnote_entity.dart';

part 'footnote_data_dto.freezed.dart';
part 'footnote_data_dto.g.dart';

/// Wire shape of the WebView bridge's `footnoteContent` message; mapped
/// to the [FootnoteEntity] domain entity by [toDomain].
@freezed
abstract class FootnoteDataDto with _$FootnoteDataDto {
  const factory FootnoteDataDto({
    required List<RubyRunDto> runs,
    required String href,
    required bool isTargetOnPage,
  }) = _FootnoteDataDto;

  const FootnoteDataDto._();

  factory FootnoteDataDto.fromJson(Map<String, dynamic> json) =>
      _$FootnoteDataDtoFromJson(json);

  FootnoteEntity toDomain() => FootnoteEntity(
    runs: runs.map((RubyRunDto run) => run.toDomain()).toList(),
    href: href,
    isTargetOnPage: isTargetOnPage,
  );
}
