import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_ruby_run_entity.dart';

part 'reader_ruby_run_dto.freezed.dart';
part 'reader_ruby_run_dto.g.dart';

/// Wire shape of one ruby run on the bridge's `onWordTapped` and
/// `footnoteContent` messages; mapped to [ReaderRubyRunEntity] by [toDomain].
/// The renderer sends `reading: null` on a run with no reading — the default
/// folds the null to '' (no ruby).
@freezed
abstract class ReaderRubyRunDto with _$ReaderRubyRunDto {
  const factory ReaderRubyRunDto({
    required String text,
    @Default('') String reading,
  }) = _ReaderRubyRunDto;

  const ReaderRubyRunDto._();

  factory ReaderRubyRunDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderRubyRunDtoFromJson(json);

  ReaderRubyRunEntity toDomain() =>
      ReaderRubyRunEntity(text: text, reading: reading);
}
