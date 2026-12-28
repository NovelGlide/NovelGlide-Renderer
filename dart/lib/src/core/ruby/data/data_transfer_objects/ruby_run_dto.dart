import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/core/ruby/domain/entities/ruby_run_entity.dart';

part 'ruby_run_dto.freezed.dart';
part 'ruby_run_dto.g.dart';

/// Wire shape of one ruby run on the bridge's `onWordTapped` and
/// `footnoteContent` messages; mapped to [RubyRunEntity] by [toDomain].
/// The renderer sends `reading: null` on a run with no reading — the default
/// folds the null to '' (no ruby).
@freezed
abstract class RubyRunDto with _$RubyRunDto {
  const factory RubyRunDto({
    required String text,
    @Default('') String reading,
  }) = _RubyRunDto;

  const RubyRunDto._();

  factory RubyRunDto.fromJson(Map<String, dynamic> json) =>
      _$RubyRunDtoFromJson(json);

  RubyRunEntity toDomain() => RubyRunEntity(text: text, reading: reading);
}
