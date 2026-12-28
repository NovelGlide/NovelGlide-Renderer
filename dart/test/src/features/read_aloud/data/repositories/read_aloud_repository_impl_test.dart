import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/repositories/read_aloud_repository_impl.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late ReadAloudRepositoryImpl repository;

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = ReadAloudRepositoryImpl(dataSource);
  });

  group('getChapterTitle (〈朗讀〉七．2 鎖定畫面的章名)', () {
    test('names each section by the title the renderer sent for it, the file '
        'name taken as is', () async {
      dataSource.addMessage('narrationToc', <String, dynamic>{
        'sections': <String, dynamic>{
          'OEBPS/ch1.xhtml': 'Chapter One',
          'OEBPS/chapter one.xhtml': 'Chapter Two',
        },
      });
      await pumpEventQueue();

      expect(repository.getChapterTitle('OEBPS/ch1.xhtml'), 'Chapter One');
      expect(
        repository.getChapterTitle('OEBPS/chapter one.xhtml'),
        'Chapter Two',
      );
      expect(repository.getChapterTitle('OEBPS/chapter%20one.xhtml'), isNull);
    });

    test('a section the renderer sent no title for, or a book with no table of '
        'contents, has none', () async {
      expect(repository.getChapterTitle('OEBPS/ch1.xhtml'), isNull);

      dataSource.addMessage('narrationToc', <String, dynamic>{
        'sections': <String, dynamic>{},
      });
      await pumpEventQueue();

      expect(repository.getChapterTitle('OEBPS/ch1.xhtml'), isNull);
    });

    test('a book opened again replaces the titles whole', () async {
      dataSource.addMessage('narrationToc', <String, dynamic>{
        'sections': <String, dynamic>{'OEBPS/ch1.xhtml': 'Chapter One'},
      });
      await pumpEventQueue();
      dataSource.addMessage('narrationToc', <String, dynamic>{
        'sections': <String, dynamic>{'OEBPS/ch2.xhtml': 'Chapter Two'},
      });
      await pumpEventQueue();

      expect(repository.getChapterTitle('OEBPS/ch1.xhtml'), isNull);
      expect(repository.getChapterTitle('OEBPS/ch2.xhtml'), 'Chapter Two');
    });

    test('TC-WVDS-TOC-2 [EG / Boundary]: a title that is not a string is left '
        'out, and the others stay', () async {
      dataSource.addMessage('narrationToc', <String, dynamic>{
        'sections': <String, dynamic>{
          'OEBPS/ch1.xhtml': 'Chapter One',
          'OEBPS/ch2.xhtml': 42,
          'OEBPS/ch3.xhtml': null,
          'OEBPS/ch4.xhtml': <String, dynamic>{'nested': 'x'},
          'OEBPS/ch5.xhtml': 'Chapter Five',
        },
      });
      await pumpEventQueue();

      expect(
        <String?>[
          for (int chapter = 1; chapter <= 5; chapter++)
            repository.getChapterTitle('OEBPS/ch$chapter.xhtml'),
        ],
        <String?>['Chapter One', null, null, null, 'Chapter Five'],
      );
    });

    test('TC-WVDS-TOC-3, 4 [EG]: a payload with no `sections` object is '
        'dropped, and the titles sent before stay', () async {
      dataSource
        ..addMessage('narrationToc', <String, dynamic>{
          'sections': <String, dynamic>{'OEBPS/ch1.xhtml': 'One'},
        })
        ..addMessage('narrationToc', <String, dynamic>{'other': 'x'})
        ..addMessage('narrationToc', 'OEBPS/ch1.xhtml')
        ..addMessage('narrationToc', <String, dynamic>{'sections': 7});
      await pumpEventQueue();

      expect(repository.getChapterTitle('OEBPS/ch1.xhtml'), 'One');
    });

    test('the reader closing stops the listening for titles', () async {
      expect(dataSource.listenerCount, isPositive);

      await dataSource.closeReader();

      expect(dataSource.listenerCount, isZero);
    });
  });

  group('onCurrentSection', () {
    test('TC-WVDS-SECTION-1 [Scenario]: a non-null sectionHref maps straight '
        'through to onCurrentSection', () async {
      final Future<String> future = repository.onCurrentSection.first;

      dataSource.addMessage('narrationCurrentSection', <String, dynamic>{
        'sectionHref': 'OEBPS/chapter2.xhtml',
      });

      await expectLater(future, completion('OEBPS/chapter2.xhtml'));
    });

    test(
      'TC-WVDS-SECTION-2 [Boundary]: an empty sectionHref string is a valid '
      'value (only null is dropped) — the renderer owns emptiness semantics',
      () async {
        final Future<String> future = repository.onCurrentSection.first;

        dataSource.addMessage('narrationCurrentSection', <String, dynamic>{
          'sectionHref': '',
        });

        await expectLater(future, completion(''));
      },
    );

    test(
      'TC-WVDS-SECTION-3 [EG]: a missing `sectionHref` key (null) is dropped '
      '— no event is emitted for it',
      () async {
        final List<String> received = <String>[];
        repository.onCurrentSection.listen(received.add);

        dataSource.addMessage('narrationCurrentSection', <String, dynamic>{
          'sectionHref': null,
        });
        await Future<void>.delayed(Duration.zero);
        expect(received, isEmpty);

        // A subsequent well-formed push still lands — the drop did not wedge
        // the stream.
        dataSource.addMessage('narrationCurrentSection', <String, dynamic>{
          'sectionHref': 'OEBPS/ch1.xhtml',
        });
        await Future<void>.delayed(Duration.zero);
        expect(received, <String>['OEBPS/ch1.xhtml']);
      },
    );

    test('TC-WVDS-SECTION-4 [EG]: a non-Map `data` payload is dropped — the '
        'route-body `is Map` guard rejects it without throwing', () async {
      final List<String> received = <String>[];
      repository.onCurrentSection.listen(received.add);

      // `data` present but not an object (a bare string) — must not throw.
      expect(
        () =>
            dataSource.addMessage('narrationCurrentSection', 'OEBPS/ch1.xhtml'),
        returnsNormally,
      );
      await Future<void>.delayed(Duration.zero);

      expect(received, isEmpty);
    });

    test('every stream ends when the reader closes', () async {
      final List<Stream<Object?>> streams = <Stream<Object?>>[
        repository.onCurrentSection,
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
