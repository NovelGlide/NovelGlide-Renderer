import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_footnote_href_dto.freezed.dart';
part 'reader_footnote_href_dto.g.dart';

/// Wire shape of the bridge's `footnoteClick` and `footnoteContentFailed`
/// messages: the footnote link the reader tapped, named by its [href].
@freezed
abstract class ReaderFootnoteHrefDto with _$ReaderFootnoteHrefDto {
  const factory ReaderFootnoteHrefDto({required String href}) =
      _ReaderFootnoteHrefDto;

  factory ReaderFootnoteHrefDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderFootnoteHrefDtoFromJson(json);
}
