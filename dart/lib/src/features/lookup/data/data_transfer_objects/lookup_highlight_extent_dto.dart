import 'package:freezed_annotation/freezed_annotation.dart';

part 'lookup_highlight_extent_dto.freezed.dart';
part 'lookup_highlight_extent_dto.g.dart';

/// Outbound payload for the `setLookupHighlightExtent` renderer route.
/// Encode-only: the app never receives this message, so the type has no
/// `fromJson`.
@Freezed(fromJson: false, toJson: true)
abstract class LookupHighlightExtentDto with _$LookupHighlightExtentDto {
  const factory LookupHighlightExtentDto({
    required String cfi,
    required int wordsBefore,
    required int wordsAfter,
    required bool isCompound,

    /// Null when the highlight covers the whole tapped word.
    required int? innerWordIndex,
  }) = _LookupHighlightExtentDto;
}
