import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_color_css_extension.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/core/ruby/domain/entities/ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/repositories/lookup_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_language_enum.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_tapped_entity.dart';

import '../../../../../helpers/log_capture.dart';
import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late LookupRepositoryImpl repository;

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = LookupRepositoryImpl(dataSource);
  });

  group('LookupRepositoryImpl', () {
    test('TC-RCWV-1 [EP]: lookupHighlightColor setter sends '
        'setLookupHighlightColor with the CSS rgba string', () {
      const int argb = 0xFF6750A4;

      repository.lookupHighlightColor = argb;

      verify(
        () => dataSource.send(
          BridgeMessageDto(
            route: 'setLookupHighlightColor',
            data: const Color(argb).toCssRgba(),
          ),
        ),
      ).called(1);
    });

    // Boundary: fully transparent black — pins that the alpha channel
    // (not just RGB) reaches the renderer through the conversion.
    test('TC-RCWV-2 [Boundary]: lookupHighlightColor setter forwards a '
        'fully-transparent ARGB value through toCssRgba() unchanged', () {
      const int argb = 0x00000000;

      repository.lookupHighlightColor = argb;

      verify(
        () => dataSource.send(
          BridgeMessageDto(
            route: 'setLookupHighlightColor',
            data: const Color(argb).toCssRgba(),
          ),
        ),
      ).called(1);
    });

    test('setLookupHighlightExtent sends the tapped word and what its '
        'highlight covers', () {
      const EpubCfiEntity cfi = EpubCfiEntity(
        cfiString: 'epubcfi(/6/4!/4/2/1:0)',
        chapterIdRef: '',
      );
      repository
        ..setLookupHighlightExtent(cfi: cfi, wordsBefore: 1, wordsAfter: 2)
        ..setLookupHighlightExtent(cfi: cfi, isCompound: true)
        ..setLookupHighlightExtent(cfi: cfi, innerWordIndex: 0);

      verifyInOrder(<void Function()>[
        () => dataSource.send(
          const BridgeMessageDto(
            route: 'setLookupHighlightExtent',
            data: <String, dynamic>{
              'cfi': 'epubcfi(/6/4!/4/2/1:0)',
              'wordsBefore': 1,
              'wordsAfter': 2,
              'isCompound': false,
              'innerWordIndex': null,
            },
          ),
        ),
        () => dataSource.send(
          const BridgeMessageDto(
            route: 'setLookupHighlightExtent',
            data: <String, dynamic>{
              'cfi': 'epubcfi(/6/4!/4/2/1:0)',
              'wordsBefore': 0,
              'wordsAfter': 0,
              'isCompound': true,
              'innerWordIndex': null,
            },
          ),
        ),
        () => dataSource.send(
          const BridgeMessageDto(
            route: 'setLookupHighlightExtent',
            data: <String, dynamic>{
              'cfi': 'epubcfi(/6/4!/4/2/1:0)',
              'wordsBefore': 0,
              'wordsAfter': 0,
              'isCompound': false,
              'innerWordIndex': 0,
            },
          ),
        ),
      ]);
    });

    test('lookUpAgain sends `lookUpAgain` with no data payload', () {
      repository.lookUpAgain();

      verify(
        () => dataSource.send(const BridgeMessageDto(route: 'lookUpAgain')),
      ).called(1);
    });

    test('TC-RCWV-3 [Scenario]: clearLookupHighlight sends '
        'clearLookupHighlight with no data payload', () {
      repository.clearLookupHighlight();

      verify(
        () => dataSource.send(
          const BridgeMessageDto(route: 'clearLookupHighlight'),
        ),
      ).called(1);
    });

    test(
      'TC-WVDS-MAP-14 [Scenario]: `onWordTapped` maps the tapped token, its '
      "anchor rect and the wire language tag onto the dictionary's locale",
      () async {
        final Future<LookupWordTappedEntity> received =
            repository.onWordTapped.first;

        dataSource.addMessage('onWordTapped', <String, dynamic>{
          'surface': '猫',
          'cfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
          'lang': 'ja',
          'rect': <String, dynamic>{
            'x': 1.5,
            'y': 2.5,
            'width': 10.0,
            'height': 20.0,
          },
          'readingPerChar': <String>['ネコ'],
          'reading': 'ネコ',
          'runs': <Map<String, dynamic>>[
            <String, dynamic>{'text': '猫', 'reading': 'ねこ'},
          ],
        });

        final LookupWordTappedEntity word = await received;
        expect(word.surface, '猫');
        expect(word.lang, LookupWordLanguageEnum.japanese);
        expect(word.rect.x, 1.5);
        expect(word.rect.height, 20.0);
        expect(word.readingPerChar, <String>['ネコ']);
        expect(word.reading, 'ネコ');
        expect(word.runs, const <RubyRunEntity>[
          RubyRunEntity(text: '猫', reading: 'ねこ'),
        ]);
      },
    );

    // Equivalence partition on the wire language tag: the DTO's ternary maps
    // 'ja' to the Japanese partition and everything else to the Chinese one,
    // so 'zh' is the other class this route can produce.
    test("TC-WVDS-MAP-15 [EP]: an `onWordTapped` tagged 'zh' resolves to the "
        'Chinese dictionary partition', () async {
      final Future<LookupWordTappedEntity> received =
          repository.onWordTapped.first;

      dataSource.addMessage('onWordTapped', <String, dynamic>{
        'surface': '貓',
        'cfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
        'lang': 'zh',
        'rect': <String, dynamic>{
          'x': 0.0,
          'y': 0.0,
          'width': 1.0,
          'height': 1.0,
        },
      });

      expect((await received).lang, LookupWordLanguageEnum.chinese);
    });

    test('TC-WVDS-SIG-4b [EP]: `onLookupDismissRequested` emits on '
        'onLookupDismissRequested', () async {
      final Future<void> received = repository.onLookupDismissRequested.first;

      dataSource.addMessage('onLookupDismissRequested');

      await expectLater(received, completes);
    });

    test('TC-WVDS-LOG-11 [EG]: `onWordTapped` naming no known language '
        'logs one warning and passes no word on', () async {
      final LogCapture logCapture = LogCapture()..start();
      addTearDown(logCapture.stop);
      final List<LookupWordTappedEntity> words = <LookupWordTappedEntity>[];
      repository.onWordTapped.listen(words.add);

      dataSource.addMessage('onWordTapped', <String, dynamic>{
        'surface': 'zebra',
        'cfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
        'lang': 'ko',
        'rect': <String, dynamic>{
          'x': 0.0,
          'y': 0.0,
          'width': 1.0,
          'height': 1.0,
        },
      });
      await Future<void>.delayed(Duration.zero);

      expect(words, isEmpty);
      expect(logCapture.warnings, hasLength(1));
      expect(
        logCapture.containsWarning(
          'Reader: a tapped word named no known language',
        ),
        isTrue,
      );
      expect(logCapture.containsWarning('zebra'), isFalse);
    });

    test('every stream ends when the reader closes', () async {
      final List<Stream<Object?>> streams = <Stream<Object?>>[
        repository.onWordTapped,
        repository.onLookupDismissRequested,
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
