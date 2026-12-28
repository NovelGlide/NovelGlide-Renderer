import 'package:freezed_annotation/freezed_annotation.dart';

part 'footnote_href_dto.freezed.dart';
part 'footnote_href_dto.g.dart';

/// Wire shape of the bridge's `footnoteClick` and `footnoteContentFailed`
/// messages: the footnote link the reader tapped, named by its [href].
@freezed
abstract class FootnoteHrefDto with _$FootnoteHrefDto {
  const factory FootnoteHrefDto({required String href}) = _FootnoteHrefDto;

  factory FootnoteHrefDto.fromJson(Map<String, dynamic> json) =>
      _$FootnoteHrefDtoFromJson(json);
}
