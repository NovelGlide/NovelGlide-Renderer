import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/highlight/data/repositories/highlight_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_entity.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_text_selection_entity.dart';

import '../../../../../helpers/reader_fixtures.dart';
import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late HighlightRepositoryImpl repository;

  setUpAll(() {
    registerFallbackValue(const BridgeMessageDto(route: 'fallback'));
  });

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = HighlightRepositoryImpl(dataSource);
  });

  group('HighlightRepositoryImpl', () {
    // Technique: Scenario — loadHighlights sends the 'loadHighlights' route
    // with every entry mapped through _toRendererJson.
    test('loadHighlights sends the route with the mapped entry list', () {
      repository.loadHighlights(<HighlightEntity>[testHighlightEntity]);

      final BridgeMessageDto captured =
          verify(() => dataSource.send(captureAny())).captured.single
              as BridgeMessageDto;

      expect(captured.route, equals('loadHighlights'));
      expect(
        captured.data,
        equals(<String, dynamic>{
          'highlights': <Map<String, dynamic>>[
            <String, dynamic>{
              'id': testHighlightEntity.id,
              'cfi': testHighlightEntity.cfi.cfiString,
              'endCfi': testHighlightEntity.endCfi.cfiString,
              'color': '#ffeb3b',
              'style': 'highlight',
            },
          ],
        }),
      );
    });

    // Technique: Boundary — an empty list is a valid call (a book with no
    // persisted highlights); must still reach the renderer, not short-circuit.
    test('loadHighlights sends an empty list through unchanged', () {
      repository.loadHighlights(const <HighlightEntity>[]);

      final BridgeMessageDto captured =
          verify(() => dataSource.send(captureAny())).captured.single
              as BridgeMessageDto;

      expect(captured.route, equals('loadHighlights'));
      expect(
        captured.data,
        equals(<String, dynamic>{'highlights': <Map<String, dynamic>>[]}),
      );
    });

    // Technique: Scenario — addHighlight sends the 'addHighlight' route with
    // the entry mapped through _toRendererJson (not wrapped in a list).
    test('addHighlight sends the route with the mapped entry', () {
      repository.addHighlight(testHighlightEntity);

      final BridgeMessageDto captured =
          verify(() => dataSource.send(captureAny())).captured.single
              as BridgeMessageDto;

      expect(captured.route, equals('addHighlight'));
      expect(
        captured.data,
        equals(<String, dynamic>{
          'id': testHighlightEntity.id,
          'cfi': testHighlightEntity.cfi.cfiString,
          'endCfi': testHighlightEntity.endCfi.cfiString,
          'color': '#ffeb3b',
          'style': 'highlight',
        }),
      );
    });

    // Technique: Scenario — removeHighlight sends only the id (no full
    // entry payload needed to remove).
    test('removeHighlight sends the route with the id only', () {
      repository.removeHighlight('highlight-001');

      verify(
        () => dataSource.send(
          const BridgeMessageDto(
            route: 'removeHighlight',
            data: <String, dynamic>{'id': 'highlight-001'},
          ),
        ),
      ).called(1);
    });

    // Technique: Equivalence partitioning — a second color/style combination
    // (blue/underline) confirms _toRendererJson isn't hard-coded to the
    // first fixture's values.
    test('updateHighlight sends the route with the mapped entry', () {
      repository.updateHighlight(testHighlightEntity2);

      final BridgeMessageDto captured =
          verify(() => dataSource.send(captureAny())).captured.single
              as BridgeMessageDto;

      expect(captured.route, equals('updateHighlight'));
      expect(
        captured.data,
        equals(<String, dynamic>{
          'id': testHighlightEntity2.id,
          'cfi': testHighlightEntity2.cfi.cfiString,
          'endCfi': testHighlightEntity2.endCfi.cfiString,
          'color': '#64b5f6',
          'style': 'underline',
        }),
      );
    });

    test('setHighlightEditing sends the bare switch, on and off', () {
      repository
        ..setHighlightEditing(isEditing: true)
        ..setHighlightEditing(isEditing: false);

      verifyInOrder(<void Function()>[
        () => dataSource.send(
          const BridgeMessageDto(route: 'setHighlightEditing', data: true),
        ),
        () => dataSource.send(
          const BridgeMessageDto(route: 'setHighlightEditing', data: false),
        ),
      ]);
    });

    test('pickHighlight sends the id, clearPickedHighlight no payload', () {
      repository
        ..pickHighlight('highlight-001')
        ..clearPickedHighlight();

      verifyInOrder(<void Function()>[
        () => dataSource.send(
          const BridgeMessageDto(
            route: 'pickHighlight',
            data: <String, dynamic>{'id': 'highlight-001'},
          ),
        ),
        () => dataSource.send(
          const BridgeMessageDto(route: 'clearPickedHighlight'),
        ),
      ]);
    });

    test('TC-RCWV-36 [EP]: clearSelection sends the clearSelection route with '
        'no payload', () {
      repository.clearSelection();

      verify(
        () => dataSource.send(const BridgeMessageDto(route: 'clearSelection')),
      ).called(1);
    });

    test(
      'TC-WVDS-MAP-16 [Scenario]: `onHighlightTapped` emits the highlight id',
      () async {
        final Future<String> received = repository.onHighlightTapped.first;

        dataSource.addMessage('onHighlightTapped', <String, dynamic>{
          'id': 'hl-1',
        });

        expect(await received, 'hl-1');
      },
    );

    test('TC-WVDS-MAP-17 [EG]: an `onHighlightTapped` with no `id` is dropped, '
        'and a later well-formed one still lands', () async {
      final List<String> received = <String>[];
      final StreamSubscription<String> sub = repository.onHighlightTapped
          .listen(received.add);

      dataSource.addMessage('onHighlightTapped', <String, dynamic>{'id': null});
      await pumpEventQueue();
      expect(received, isEmpty);

      dataSource.addMessage('onHighlightTapped', <String, dynamic>{
        'id': 'hl-2',
      });
      await pumpEventQueue();
      expect(received, <String>['hl-2']);
      await sub.cancel();
    });

    test('TC-WVDS-SIG-4a [EP]: `onTappedOutsideHighlights` emits on '
        'onTappedOutsideHighlights', () async {
      final Future<void> received = repository.onTappedOutsideHighlights.first;

      dataSource.addMessage('onTappedOutsideHighlights');

      await expectLater(received, completes);
    });

    test('TC-WVDS-MAP-13 [Scenario]: `onTextSelected` maps both CFIs and the '
        'selected text', () async {
      final Future<HighlightTextSelectionEntity> received =
          repository.onTextSelected.first;

      dataSource.addMessage('onTextSelected', <String, dynamic>{
        'startCfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
        'endCfi': 'epubcfi(/6/4[chap01]!/4/2/1:9)',
        'text': 'selected run',
      });

      final HighlightTextSelectionEntity selection = await received;
      expect(selection.startCfi.cfiString, 'epubcfi(/6/4[chap01]!/4/2/1:0)');
      expect(selection.endCfi.cfiString, 'epubcfi(/6/4[chap01]!/4/2/1:9)');
      expect(selection.text, 'selected run');
    });

    test('TC-WVDS-SIG-4 [EP]: `onSelectionDismissed` emits on '
        'onSelectionDismissed', () async {
      final Future<void> received = repository.onSelectionDismissed.first;

      dataSource.addMessage('onSelectionDismissed');

      await expectLater(received, completes);
    });

    test('every stream ends when the reader closes', () async {
      final List<Stream<Object?>> streams = <Stream<Object?>>[
        repository.onHighlightTapped,
        repository.onTappedOutsideHighlights,
        repository.onTextSelected,
        repository.onSelectionDismissed,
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
