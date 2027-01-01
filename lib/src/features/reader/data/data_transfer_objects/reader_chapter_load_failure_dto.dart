import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_transfer_objects/reader_chapter_load_failure_cause_converter.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';

part 'reader_chapter_load_failure_dto.freezed.dart';
part 'reader_chapter_load_failure_dto.g.dart';

/// Wire shape of a chapter entry's read failure, `{"cause": "<code>"}`, on
/// both legs of its round trip: the reader server's refusal body, and the
/// renderer's `chapterLoadFailed` bridge message that hands the same cause
/// back once the refused entry turns out to be a chapter document.
@freezed
abstract class ReaderChapterLoadFailureDto with _$ReaderChapterLoadFailureDto {
  const factory ReaderChapterLoadFailureDto({
    /// Null when the message names no cause this app knows — a renderer
    /// built against a different cause set.
    @ReaderChapterLoadFailureCauseConverter()
    required ReaderChapterLoadFailureCauseEnum? cause,
  }) = _ReaderChapterLoadFailureDto;

  factory ReaderChapterLoadFailureDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderChapterLoadFailureDtoFromJson(json);
}
