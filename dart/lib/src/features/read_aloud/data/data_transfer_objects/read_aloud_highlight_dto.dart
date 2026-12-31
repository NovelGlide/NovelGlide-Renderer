import 'package:freezed_annotation/freezed_annotation.dart';

part 'read_aloud_highlight_dto.freezed.dart';
part 'read_aloud_highlight_dto.g.dart';

/// Outbound payload for the `readAloudHighlight` renderer route: the sentence
/// to highlight, from the position of its first character [startCfi] to the
/// position just after its last [endCfi]. Encode-only: the app never receives
/// this message.
@Freezed(fromJson: false, toJson: true)
abstract class ReadAloudHighlightDto with _$ReadAloudHighlightDto {
  const factory ReadAloudHighlightDto({
    required String startCfi,
    required String endCfi,

    /// The id of the element of the sentence's section to highlight whole in
    /// place of the sentence; left out when null, which the renderer reads as
    /// no element.
    @JsonKey(includeIfNull: false) String? elementId,

    /// Where the voice starts when it reads only the rest of it; left out when
    /// null, which the renderer reads as from the start.
    @JsonKey(includeIfNull: false) String? readFromCfi,
  }) = _ReadAloudHighlightDto;
}
