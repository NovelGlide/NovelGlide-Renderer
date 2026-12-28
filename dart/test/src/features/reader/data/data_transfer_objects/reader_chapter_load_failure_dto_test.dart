import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_transfer_objects/reader_chapter_load_failure_dto.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';

// `{"cause": …}` on both legs: the reader server's refusal body (toJson) and
// the renderer's `chapterLoadFailed` message (fromJson).
//
// Techniques: decision table over the four causes, boundary (no cause),
// error guessing for what a renderer out of step could send.
void main() {
  group('ReaderChapterLoadFailureDto', () {
    for (final (ReaderChapterLoadFailureCauseEnum cause, String code)
        in <(ReaderChapterLoadFailureCauseEnum, String)>[
          (ReaderChapterLoadFailureCauseEnum.tooLarge, 'tooLarge'),
          (
            ReaderChapterLoadFailureCauseEnum.unsupportedCompression,
            'unsupportedCompression',
          ),
          (ReaderChapterLoadFailureCauseEnum.damaged, 'damaged'),
          (ReaderChapterLoadFailureCauseEnum.unreadable, 'unreadable'),
        ]) {
      test('[DT] toJson writes $cause as {cause: "$code"}', () {
        expect(
          ReaderChapterLoadFailureDto(cause: cause).toJson(),
          <String, dynamic>{'cause': code},
        );
      });

      test('[DT] fromJson reads {cause: "$code"} as $cause', () {
        expect(
          ReaderChapterLoadFailureDto.fromJson(<String, dynamic>{
            'cause': code,
          }).cause,
          cause,
        );
      });
    }

    test('[BVA] toJson keeps the key with a null value when there is no '
        'cause', () {
      expect(
        const ReaderChapterLoadFailureDto(cause: null).toJson(),
        <String, dynamic>{'cause': null},
      );
    });

    for (final (String label, Map<String, dynamic> message)
        in <(String, Map<String, dynamic>)>[
          ('an unknown cause', <String, dynamic>{'cause': 'melted'}),
          ('no cause key', <String, dynamic>{}),
          ('a null cause', <String, dynamic>{'cause': null}),
          ('a number', <String, dynamic>{'cause': 422}),
          (
            'a nested object',
            <String, dynamic>{
              'cause': <String, dynamic>{'cause': 'damaged'},
            },
          ),
        ]) {
      test('[EG] fromJson reads $label as no cause instead of throwing', () {
        expect(ReaderChapterLoadFailureDto.fromJson(message).cause, isNull);
      });
    }
  });
}
