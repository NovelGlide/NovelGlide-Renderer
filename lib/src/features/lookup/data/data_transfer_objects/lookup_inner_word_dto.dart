import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_inner_word_entity.dart';

part 'lookup_inner_word_dto.freezed.dart';
part 'lookup_inner_word_dto.g.dart';

/// Wire shape of one of the `innerWords` in the WebView bridge's
/// `onWordTapped` message.
@freezed
abstract class LookupInnerWordDto with _$LookupInnerWordDto {
  const factory LookupInnerWordDto({
    required int start,
    required String text,
    @Default(<String>[]) List<String> forms,
    @Default(<String>[]) List<String> readingPerChar,
    @Default(<String>[]) List<String> interchangeForms,
  }) = _LookupInnerWordDto;

  const LookupInnerWordDto._();

  factory LookupInnerWordDto.fromJson(Map<String, dynamic> json) =>
      _$LookupInnerWordDtoFromJson(json);

  LookupInnerWordEntity toDomain() => LookupInnerWordEntity(
    start: start,
    text: text,
    forms: forms,
    readingPerChar: readingPerChar,
    interchangeForms: interchangeForms,
  );
}
