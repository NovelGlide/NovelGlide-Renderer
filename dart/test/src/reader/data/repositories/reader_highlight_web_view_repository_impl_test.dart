import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/extensions/reader_color_css_extension.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_highlight_web_view_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_highlight_entity.dart';

import '../../../../helpers/reader_fixtures.dart';
import '../../../../helpers/reader_mocks.dart';

void main() {
  late MockReaderWebViewDataSource mockDataSource;
  late ReaderHighlightWebViewRepositoryImpl repository;

  setUpAll(() {
    registerFallbackValue(const ReaderWebMessageDto(route: 'fallback'));
  });

  setUp(() {
    mockDataSource = MockReaderWebViewDataSource();
    repository = ReaderHighlightWebViewRepositoryImpl(mockDataSource);
  });

  tearDown(() async {
    await mockDataSource.onHighlightTappedController.close();
    await mockDataSource.onTappedOutsideHighlightsController.close();
  });

  group('ReaderHighlightWebViewRepositoryImpl', () {
    // Technique: Scenario — loadHighlights sends the 'loadHighlights' route
    // with every entry mapped through _toRendererJson.
    test('loadHighlights sends the route with the mapped entry list', () {
      repository.loadHighlights(<ReaderHighlightEntity>[testHighlightEntity]);

      final ReaderWebMessageDto captured =
          verify(() => mockDataSource.send(captureAny())).captured.single
              as ReaderWebMessageDto;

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
      repository.loadHighlights(const <ReaderHighlightEntity>[]);

      final ReaderWebMessageDto captured =
          verify(() => mockDataSource.send(captureAny())).captured.single
              as ReaderWebMessageDto;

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

      final ReaderWebMessageDto captured =
          verify(() => mockDataSource.send(captureAny())).captured.single
              as ReaderWebMessageDto;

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
        () => mockDataSource.send(
          const ReaderWebMessageDto(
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

      final ReaderWebMessageDto captured =
          verify(() => mockDataSource.send(captureAny())).captured.single
              as ReaderWebMessageDto;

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
        () => mockDataSource.send(
          const ReaderWebMessageDto(route: 'setHighlightEditing', data: true),
        ),
        () => mockDataSource.send(
          const ReaderWebMessageDto(route: 'setHighlightEditing', data: false),
        ),
      ]);
    });

    test('pickHighlight sends the id, clearPickedHighlight no payload', () {
      repository
        ..pickHighlight('highlight-001')
        ..clearPickedHighlight();

      verifyInOrder(<void Function()>[
        () => mockDataSource.send(
          const ReaderWebMessageDto(
            route: 'pickHighlight',
            data: <String, dynamic>{'id': 'highlight-001'},
          ),
        ),
        () => mockDataSource.send(
          const ReaderWebMessageDto(route: 'clearPickedHighlight'),
        ),
      ]);
    });

    test('markOutlineColor sends the colour as CSS', () {
      repository.markOutlineColor = 0xFF102030;

      final ReaderWebMessageDto captured =
          verify(() => mockDataSource.send(captureAny())).captured.single
              as ReaderWebMessageDto;

      expect(captured.route, equals('setMarkOutlineColor'));
      expect(captured.data, equals(const Color(0xFF102030).toCssRgba()));
    });

    test('onTappedOutsideHighlights forwards the data source stream', () async {
      final Future<void> received = repository.onTappedOutsideHighlights.first;

      mockDataSource.onTappedOutsideHighlightsController.add(null);

      await expectLater(received, completes);
    });

    // Technique: Scenario — onHighlightTapped is a pure passthrough of the
    // data source's stream; the repository adds no transformation.
    test(
      'onHighlightTapped forwards the data source stream verbatim',
      () async {
        final Future<List<String>> collected = repository.onHighlightTapped
            .take(1)
            .toList();

        mockDataSource.onHighlightTappedController.add('highlight-001');

        expect(await collected, equals(<String>['highlight-001']));
      },
    );
  });
}
