import 'package:freezed_annotation/freezed_annotation.dart';

part 'read_aloud_follow_cfi_request_dto.freezed.dart';
part 'read_aloud_follow_cfi_request_dto.g.dart';

/// Outbound payload for the `narrationFollowCfi` renderer route. Encode-only:
/// the app never receives this message, so the type has no `fromJson`.
@Freezed(fromJson: false, toJson: true)
abstract class ReadAloudFollowCfiRequestDto
    with _$ReadAloudFollowCfiRequestDto {
  const factory ReadAloudFollowCfiRequestDto({required String cfi}) =
      _ReadAloudFollowCfiRequestDto;
}
