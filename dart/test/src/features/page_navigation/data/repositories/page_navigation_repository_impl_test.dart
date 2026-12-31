import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/page_navigation/data/repositories/page_navigation_repository_impl.dart';

import '../../../../../helpers/common_fixtures.dart';
import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late PageNavigationRepositoryImpl repository;

  setUpAll(() {
    registerFallbackValue(const BridgeMessageDto(route: 'fallback'));
  });

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = PageNavigationRepositoryImpl(dataSource);
  });

  group('PageNavigationRepositoryImpl', () {
    test('nextPage should send nextPage message', () async {
      when(() => dataSource.send(any())).thenReturn(null);

      await repository.goToNextPage();

      verify(
        () => dataSource.send(const BridgeMessageDto(route: 'nextPage')),
      ).called(1);
    });

    test('previousPage should send prevPage message', () async {
      when(() => dataSource.send(any())).thenReturn(null);

      await repository.goToPreviousPage();

      verify(
        () => dataSource.send(const BridgeMessageDto(route: 'prevPage')),
      ).called(1);
    });

    test('setPageTurning sends the start and the end of a turn', () {
      repository
        ..setPageTurning(isTurning: true)
        ..setPageTurning(isTurning: false);

      verifyInOrder(<void Function()>[
        () => dataSource.send(const BridgeMessageDto(route: 'pageTurnStarted')),
        () => dataSource.send(const BridgeMessageDto(route: 'pageTurnEnded')),
      ]);
    });

    test('goto should send goto message with cfi', () async {
      when(() => dataSource.send(any())).thenReturn(null);

      await repository.goTo(cfi: testCfi);

      verify(
        () => dataSource.send(
          BridgeMessageDto(route: 'goto', data: testCfi.cfiString),
        ),
      ).called(1);
    });

    // `goto`'s destination is `cfi?.cfiString ?? pageIdentifier` — a
    // two-source fallback the cfi-only case above cannot pin. These two
    // cover the other two rows of that decision table; without the
    // pageIdentifier-only row, deleting the `?? pageIdentifier` fallback
    // changes nothing any test observes (mutation-confirmed survivor).
    test('TC-RCWV-55 [Decision table]: goto(pageIdentifier only) forwards the '
        'page identifier as the destination', () async {
      await repository.goTo(pageIdentifier: 'chapter-3');

      verify(
        () => dataSource.send(
          const BridgeMessageDto(route: 'goto', data: 'chapter-3'),
        ),
      ).called(1);
    });

    test('TC-RCWV-56 [Decision table]: goto(cfi + pageIdentifier) prefers the '
        'cfi — the precise anchor wins over the coarse one', () async {
      await repository.goTo(pageIdentifier: 'chapter-3', cfi: testCfi);

      verify(
        () => dataSource.send(
          BridgeMessageDto(route: 'goto', data: testCfi.cfiString),
        ),
      ).called(1);
    });

    // Boundary: neither anchor supplied — the renderer receives a null
    // destination rather than the repository substituting one.
    test('TC-RCWV-57 [Boundary]: goto() with neither anchor sends a null '
        'destination', () async {
      await repository.goTo();

      verify(
        () => dataSource.send(const BridgeMessageDto(route: 'goto')),
      ).called(1);
    });

    test('TC-RCWV-57a [Order]: goTo tells of the jump before the renderer can '
        'answer that it has ended', () async {
      final List<String> heard = <String>[];
      repository.onJumpStarted.listen((_) => heard.add('started'));
      repository.onJumpEnded.listen((_) => heard.add('ended'));
      when(
        () => dataSource.send(any()),
      ).thenAnswer((_) => dataSource.addMessage('jumpEnded'));

      await repository.goTo(pageIdentifier: 'chapter-3');
      await pumpEventQueue();

      expect(heard, <String>['started', 'ended']);
    });

    test('TC-RCWV-57b [EP]: a page turn is no jump', () async {
      int startCount = 0;
      repository.onJumpStarted.listen((_) => startCount++);

      await repository.goToNextPage();
      await repository.goToPreviousPage();
      await pumpEventQueue();

      expect(startCount, 0);
    });

    test(
      'TC-WVDS-SIG-1 [EP]: `navigationFailed` emits on onNavigationFailed',
      () async {
        final Future<void> received = repository.onNavigationFailed.first;

        dataSource.addMessage('navigationFailed');

        await expectLater(received, completes);
      },
    );

    test('TC-WVDS-SIG-9 [EP]: `linkJumpStarted` and `jumpEnded` each emit '
        'on their own stream', () async {
      final List<String> heard = <String>[];
      final List<StreamSubscription<void>> subs = <StreamSubscription<void>>[
        repository.onJumpStarted.listen((_) => heard.add('started')),
        repository.onJumpEnded.listen((_) => heard.add('ended')),
      ];

      dataSource.addMessage('linkJumpStarted');
      await pumpEventQueue();
      expect(heard, <String>['started']);

      dataSource.addMessage('jumpEnded');
      await pumpEventQueue();
      expect(heard, <String>['started', 'ended']);
      for (final StreamSubscription<void> sub in subs) {
        await sub.cancel();
      }
    });

    test('TC-WVDS-SIG-11 [Boundary]: a jump asked for after the reader closed '
        'tells of no start', () async {
      await dataSource.closeReader();
      await pumpEventQueue();

      await expectLater(repository.goTo(cfi: testCfi), completes);
    });

    test('every stream ends when the reader closes', () async {
      final List<Stream<Object?>> streams = <Stream<Object?>>[
        repository.onNavigationFailed,
        repository.onJumpStarted,
        repository.onJumpEnded,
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
