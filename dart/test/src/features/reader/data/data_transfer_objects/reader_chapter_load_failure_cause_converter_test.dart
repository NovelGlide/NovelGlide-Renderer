// The code table of [ReaderChapterLoadFailureCauseConverter], against a table written out by
// literal.
//
// Techniques: decision table (one row per member), round trip, error guessing
// for what no member owns.

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_transfer_objects/reader_chapter_load_failure_cause_converter.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';

import '../../../../../helpers/log_capture.dart';

void main() {
  const ReaderChapterLoadFailureCauseConverter failureCause =
      ReaderChapterLoadFailureCauseConverter();

  // The one table read from the WebView: it takes any JSON value and gives
  // null for what no member owns, so it has its own cases rather than the
  // shared contract's string-in, string-out shape.
  group('ReaderChapterLoadFailureCauseConverter', () {
    const Map<ReaderChapterLoadFailureCauseEnum, String> codes =
        <ReaderChapterLoadFailureCauseEnum, String>{
          ReaderChapterLoadFailureCauseEnum.tooLarge: 'tooLarge',
          ReaderChapterLoadFailureCauseEnum.unsupportedCompression:
              'unsupportedCompression',
          ReaderChapterLoadFailureCauseEnum.damaged: 'damaged',
          ReaderChapterLoadFailureCauseEnum.unreadable: 'unreadable',
        };
    late LogCapture logs;

    setUp(() => logs = LogCapture()..start());
    tearDown(() => logs.stop());

    test('[Census] the code table names every member, each code once', () {
      expect(
        codes.keys.toSet(),
        equals(ReaderChapterLoadFailureCauseEnum.values.toSet()),
      );
      expect(
        codes.values.toSet(),
        hasLength(ReaderChapterLoadFailureCauseEnum.values.length),
      );
    });

    test('[DT] toJson writes each member as its pinned code', () {
      codes.forEach((ReaderChapterLoadFailureCauseEnum member, String code) {
        expect(failureCause.toJson(member), equals(code), reason: '$member');
      });
    });

    test('[BVA] toJson writes no cause as null', () {
      expect(failureCause.toJson(null), isNull);
    });

    test('[DT] fromJson reads each pinned code back as its member', () {
      codes.forEach((ReaderChapterLoadFailureCauseEnum member, String code) {
        expect(failureCause.fromJson(code), equals(member), reason: code);
      });
    });

    test('[Round trip] every member survives toJson then fromJson', () {
      for (final ReaderChapterLoadFailureCauseEnum member
          in ReaderChapterLoadFailureCauseEnum.values) {
        expect(failureCause.fromJson(failureCause.toJson(member)), member);
      }
    });

    for (final Object? unreadable in <Object?>[
      null,
      'melted',
      '',
      'TooLarge',
      42,
      true,
      <String>['tooLarge'],
      <String, dynamic>{'cause': 'tooLarge'},
    ]) {
      test('[EG] fromJson reads ${jsonEncode(unreadable)} as no cause, '
          'without throwing or logging', () {
        expect(failureCause.fromJson(unreadable), isNull);
        expect(logs.messages, isEmpty);
      });
    }
  });
}
