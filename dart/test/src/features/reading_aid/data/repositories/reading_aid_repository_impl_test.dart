import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/repositories/reading_aid_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_book_script_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_language_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_zh_reading_mode_enum.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late ReadingAidRepositoryImpl repository;

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = ReadingAidRepositoryImpl(dataSource);
  });

  group('ReadingAidRepositoryImpl', () {
    // setReadingAid is the one command with a structured payload: two enums
    // wire-encoded to their bridge codes plus two booleans. Two cases chosen
    // pairwise so every enum value under test and both boolean values
    // appear, and so a payload carrying either enum's code under the other
    // enum-typed field's key shows up as a mismatch.
    test('TC-RCWV-37 [Pairwise]: setReadingAid(enabled, taiwanZhuyin, '
        'japanese, toneSandhi) wire-encodes both enums to their codes', () {
      repository.setReadingAid(
        enabled: true,
        zhReadingMode: ReadingAidZhReadingModeEnum.taiwanZhuyin,
        language: ReadingAidLanguageEnum.japanese,
        toneSandhi: true,
      );

      verify(
        () => dataSource.send(
          const BridgeMessageDto(
            route: 'setReadingAid',
            data: <String, dynamic>{
              'enabled': true,
              'zhReadingMode': 'taiwanZhuyin',
              'language': 'japanese',
              'toneSandhi': true,
            },
          ),
        ),
      ).called(1);
    });

    test('TC-RCWV-38 [Pairwise]: setReadingAid(disabled, hanyuPinyin, chinese, '
        'no tone sandhi) sends the complementary payload', () {
      repository.setReadingAid(
        enabled: false,
        zhReadingMode: ReadingAidZhReadingModeEnum.hanyuPinyin,
        language: ReadingAidLanguageEnum.chinese,
        toneSandhi: false,
      );

      verify(
        () => dataSource.send(
          const BridgeMessageDto(
            route: 'setReadingAid',
            data: <String, dynamic>{
              'enabled': false,
              'zhReadingMode': 'hanyuPinyin',
              'language': 'chinese',
              'toneSandhi': false,
            },
          ),
        ),
      ).called(1);
    });

    // `setBookScript`'s parser is a closed vocabulary with a default-deny
    // arm: only the two recognised wire strings unlock their scripts and
    // everything else — including an absent key — resolves to `unknown`,
    // which the Dart gate treats as the safe Hanyu-Pinyin path.
    //
    // Technique: decision table over the parser's arms, one case per arm.
    test('TC-WVDS-MAP-20 [Decision table]: `setBookScript` resolves each wire '
        'value to its script, defaulting unrecognised and absent values to '
        'unknown', () async {
      final List<ReadingAidBookScriptEnum> received =
          <ReadingAidBookScriptEnum>[];
      final StreamSubscription<ReadingAidBookScriptEnum> sub = repository
          .onSetBookScript
          .listen(received.add);

      dataSource.addMessage('setBookScript', <String, dynamic>{
        'script': 'hant',
      });
      dataSource.addMessage('setBookScript', <String, dynamic>{
        'script': 'hans',
      });
      dataSource.addMessage('setBookScript', <String, dynamic>{
        'script': 'latin',
      });
      dataSource.addMessage('setBookScript', <String, dynamic>{});
      await pumpEventQueue();

      expect(received, <ReadingAidBookScriptEnum>[
        ReadingAidBookScriptEnum.hant,
        ReadingAidBookScriptEnum.hans,
        ReadingAidBookScriptEnum.unknown,
        ReadingAidBookScriptEnum.unknown,
      ]);
      await sub.cancel();
    });

    // Payload-less BY CONTRACT (privacy F-1): the renderer never forwards
    // EPUB text on this route, so a payload — if one ever appeared — must
    // still produce a bare signal and nothing else.
    test('TC-WVDS-SIG-5 [EP]: `onReadingAidError` emits on onReadingAidError '
        'and carries no payload', () async {
      final Future<void> received = repository.onReadingAidError.first;

      dataSource.addMessage('onReadingAidError', <String, dynamic>{
        'surface': 'should be ignored',
      });

      await expectLater(received, completes);
    });

    test('every stream ends when the reader closes', () async {
      final List<Stream<Object?>> streams = <Stream<Object?>>[
        repository.onSetBookScript,
        repository.onReadingAidError,
      ];
      final Future<void> ended = Future.wait(<Future<void>>[
        for (final Stream<Object?> stream in streams)
          expectLater(stream, emitsDone),
      ]);

      await dataSource.closeReader();

      await ended;
    });
  });
}
