import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_footnote_entity.dart';

part 'reader_footnote_data_dto.freezed.dart';
part 'reader_footnote_data_dto.g.dart';

/// Wire shape of the WebView bridge's `footnoteContent` message; mapped
/// to the [ReaderFootnoteEntity] domain entity by [toDomain].
@freezed
abstract class ReaderFootnoteDataDto with _$ReaderFootnoteDataDto {
  const factory ReaderFootnoteDataDto({
    required String text,
    required String href,
    required bool isTargetOnPage,
  }) = _ReaderFootnoteDataDto;

  const ReaderFootnoteDataDto._();

  factory ReaderFootnoteDataDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderFootnoteDataDtoFromJson(json);

  ReaderFootnoteEntity toDomain() => ReaderFootnoteEntity(
    text: text,
    href: href,
    isTargetOnPage: isTargetOnPage,
  );
}
