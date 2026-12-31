import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/reading_position/data/repositories/reading_position_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_state_entity.dart';
import 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_viewport_size_entity.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late ReadingPositionRepositoryImpl repository;

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = ReadingPositionRepositoryImpl(dataSource);
  });

  group('ReadingPositionRepositoryImpl', () {
    test('TC-WVDS-MAP-1 [Scenario]: `setState` maps the renderer frame onto '
        'onSetState', () async {
      final Future<ReadingPositionStateEntity> received =
          repository.onSetState.first;

      dataSource.addMessage('setState', <String, dynamic>{
        'breadcrumb': 'Chapter 1',
        'chapterIdentifier': 'ch1.xhtml',
        'startCfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
        'chapterCurrentPage': 2,
        'chapterTotalPage': 9,
        'atStart': false,
        'atEnd': true,
        'actualColumnCount': 2,
        'canSpread': true,
        'bookFraction': 0.25,
      });

      final ReadingPositionStateEntity data = await received;
      expect(data.breadcrumb, 'Chapter 1');
      expect(data.chapterIdentifier, 'ch1.xhtml');
      expect(
        data.startCfi,
        const EpubCfiEntity(
          cfiString: 'epubcfi(/6/4[chap01]!/4/2/1:0)',
          chapterIdRef: 'chap01',
        ),
      );
      expect(data.chapterCurrentPage, 2);
      expect(data.chapterTotalPage, 9);
      expect(data.atStart, isFalse);
      expect(data.atEnd, isTrue);
      expect(data.actualColumnCount, 2);
      expect(data.canSpread, isTrue);
      expect(data.bookFraction, 0.25);
    });

    // Boundary: the renderer's minimal frame. Every optional key absent —
    // the DTO defaults (atStart/atEnd false, one column) must apply rather
    // than the event being dropped.
    test('TC-WVDS-MAP-2 [Boundary]: a `setState` frame with every optional key '
        'absent still emits, with the documented defaults', () async {
      final Future<ReadingPositionStateEntity> received =
          repository.onSetState.first;

      dataSource.addMessage('setState', <String, dynamic>{});

      final ReadingPositionStateEntity data = await received;
      expect(data.atStart, isFalse);
      expect(data.atEnd, isFalse);
      expect(data.actualColumnCount, 1);
      expect(data.startCfi, isNull);
      expect(data.bookFraction, isNull);
    });

    test(
      'TC-WVDS-MAP-3 [EG]: a non-object `setState` payload is dropped without '
      'throwing',
      () async {
        final List<ReadingPositionStateEntity> received =
            <ReadingPositionStateEntity>[];
        final StreamSubscription<ReadingPositionStateEntity> sub = repository
            .onSetState
            .listen(received.add);

        expect(
          () => dataSource.addMessage('setState', 'not-an-object'),
          returnsNormally,
        );
        await pumpEventQueue();

        expect(received, isEmpty);
        await sub.cancel();
      },
    );

    test(
      'TC-WVDS-MAP-4 [Scenario]: `navigationLanded` emits the confirmed CFI',
      () async {
        final Future<String> received = repository.onNavigationLanded.first;

        dataSource.addMessage('navigationLanded', <String, dynamic>{
          'cfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
        });

        expect(await received, 'epubcfi(/6/4[chap01]!/4/2/1:0)');
      },
    );

    // The inner null guard: a frame with no `cfi` is dropped rather than
    // emitting an empty destination that would clear a fresher cached frame.
    test(
      'TC-WVDS-MAP-5 [EG]: a `navigationLanded` frame with no `cfi` is dropped, '
      'and a later well-formed one still lands',
      () async {
        final List<String> received = <String>[];
        final StreamSubscription<String> sub = repository.onNavigationLanded
            .listen(received.add);

        dataSource.addMessage('navigationLanded', <String, dynamic>{
          'cfi': null,
        });
        await pumpEventQueue();
        expect(received, isEmpty);

        dataSource.addMessage('navigationLanded', <String, dynamic>{
          'cfi': 'x',
        });
        await pumpEventQueue();
        expect(received, <String>['x']);
        await sub.cancel();
      },
    );

    test('TC-WVDS-MAP-11 [Decision table]: `setWritingMode` emits the '
        'vertical-rl flag for both values', () async {
      final List<bool> received = <bool>[];
      final StreamSubscription<bool> sub = repository.onSetWritingMode.listen(
        received.add,
      );

      dataSource.addMessage('setWritingMode', <String, dynamic>{
        'isVerticalRl': true,
      });
      dataSource.addMessage('setWritingMode', <String, dynamic>{
        'isVerticalRl': false,
      });
      await pumpEventQueue();

      expect(received, <bool>[true, false]);
      await sub.cancel();
    });

    // Boundary: unlike the other routes' null guards, this one has a DEFAULT
    // — an absent flag means horizontal, and the event still emits. Deleting
    // the `?? false` would make the field nullable and fail to compile, so
    // this case is the behavioural half: absent must mean `false`, never
    // "drop the frame".
    test('TC-WVDS-MAP-12 [Boundary]: a `setWritingMode` with no `isVerticalRl` '
        'key emits false rather than dropping the event', () async {
      final Future<bool> received = repository.onSetWritingMode.first;

      dataSource.addMessage('setWritingMode', <String, dynamic>{});

      expect(await received, isFalse);
    });

    // The consumer half of a bridge string whose producer lives in
    // `renderer/src/reading-position/ReadingPositionService.ts` (pinned in `renderer/test/app/ReaderRoutes.test.ts` by TC-RA-LS-01). Both ends
    // spell it independently, so a rename on either side compiles cleanly and
    // fails only at runtime, silently disabling every post-resize cache
    // reseed — the failure this pair exists to convert into a red test.
    test('TC-WVDS-LS-1 [Scenario]: a `layoutSettled` message emits on '
        'onLayoutSettled, with the size the page is laid out for', () async {
      final Future<ReadingPositionViewportSizeEntity> received =
          repository.onLayoutSettled.first;
      dataSource.addMessage('layoutSettled', <String, dynamic>{
        'viewportWidth': 834,
        'viewportHeight': 1100.5,
      });

      expect(
        await received,
        const ReadingPositionViewportSizeEntity(width: 834, height: 1100.5),
      );
    });

    test('TC-WVDS-LS-2 [Mutation]: an unrelated message does NOT emit on '
        'onLayoutSettled — the route is keyed on the string, not on "some '
        'message arrived"', () async {
      bool emitted = false;
      final StreamSubscription<void> sub = repository.onLayoutSettled.listen(
        (void _) => emitted = true,
      );
      dataSource.addMessage('loadDone');
      await Future<void>.delayed(Duration.zero);

      expect(emitted, isFalse);
      await sub.cancel();
    });

    test('every stream ends when the reader closes', () async {
      final List<Stream<Object?>> streams = <Stream<Object?>>[
        repository.onSetState,
        repository.onSetWritingMode,
        repository.onNavigationLanded,
        repository.onLayoutSettled,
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
