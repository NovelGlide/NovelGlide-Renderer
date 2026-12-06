import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_read_aloud_highlight_dto.freezed.dart';
part 'reader_read_aloud_highlight_dto.g.dart';

/// Outbound payload for the `readAloudHighlight` renderer route: the sentence
/// to highlight, from the position of its first character [startCfi] to the
/// position just after its last [endCfi]. Encode-only: the app never receives
/// this message.
@Freezed(fromJson: false, toJson: true)
abstract class ReaderReadAloudHighlightDto with _$ReaderReadAloudHighlightDto {
  const factory ReaderReadAloudHighlightDto({
    required String startCfi,
    required String endCfi,

    /// The id of the element of the sentence's section to highlight whole in
    /// place of the sentence; left out when null, which the renderer reads as
    /// no element.
    @JsonKey(includeIfNull: false) String? elementId,
  }) = _ReaderReadAloudHighlightDto;
}
