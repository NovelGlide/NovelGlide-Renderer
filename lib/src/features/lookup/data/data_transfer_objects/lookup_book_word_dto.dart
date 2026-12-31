import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_book_word_entity.dart';

part 'lookup_book_word_dto.freezed.dart';
part 'lookup_book_word_dto.g.dart';

/// Wire shape of one of the `words` in the WebView bridge's `onWordTapped`
/// message.
@freezed
abstract class LookupBookWordDto with _$LookupBookWordDto {
  const factory LookupBookWordDto({
    required String text,
    @Default(<String>[]) List<String> forms,
  }) = _LookupBookWordDto;

  const LookupBookWordDto._();

  factory LookupBookWordDto.fromJson(Map<String, dynamic> json) =>
      _$LookupBookWordDtoFromJson(json);

  LookupBookWordEntity toDomain() =>
      LookupBookWordEntity(text: text, forms: forms);
}
