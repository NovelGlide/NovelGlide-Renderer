import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_lookup_highlight_extent_dto.freezed.dart';
part 'reader_lookup_highlight_extent_dto.g.dart';

/// Outbound payload for the `setLookupHighlightExtent` renderer route.
/// Encode-only: the app never receives this message, so the type has no
/// `fromJson`.
@Freezed(fromJson: false, toJson: true)
abstract class ReaderLookupHighlightExtentDto
    with _$ReaderLookupHighlightExtentDto {
  const factory ReaderLookupHighlightExtentDto({
    required String cfi,
    required int wordsBefore,
    required int wordsAfter,
    required bool isCompound,
  }) = _ReaderLookupHighlightExtentDto;
}
