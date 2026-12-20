import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_follow_cfi_request_dto.freezed.dart';
part 'reader_follow_cfi_request_dto.g.dart';

/// Outbound payload for the `narrationFollowCfi` renderer route. Encode-only:
/// the app never receives this message, so the type has no `fromJson`.
@Freezed(fromJson: false, toJson: true)
abstract class ReaderFollowCfiRequestDto with _$ReaderFollowCfiRequestDto {
  const factory ReaderFollowCfiRequestDto({required String cfi}) =
      _ReaderFollowCfiRequestDto;
}
