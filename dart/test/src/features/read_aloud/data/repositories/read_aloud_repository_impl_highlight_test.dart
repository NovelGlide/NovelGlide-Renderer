// The read-aloud highlight messages between the repository and the renderer:
// `readAloudHighlight` and `readAloudClearHighlight` out, `readAloudPageTurns`
// back.
//
// A tag in a test name names the behaviour it pins:
// - [D1] readAloudHighlight sends the sentence's two positions under the
//   keys startCfi and endCfi, and an element's id under elementId and the
//   place a voice starts inside it under readFromCfi only when there is one.
// - [D2] readAloudClearHighlight sends the route with no payload.
// - [D3] onReadAloudPageTurns gives each message as
//   ReadAloudPageTurnsEntity.
// - [D4] a message this build cannot read gives no event.
// - [D6] onReadAloudPageTurns ends when the reader closes.
//
// Technique: contract (one literal message per route).

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/repositories/read_aloud_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_page_turn_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_page_turns_entity.dart';

import '../../../../../helpers/reader_mocks.dart';

/// A well-formed message; each malformed row changes one thing in it.
Map<String, dynamic> _buildGoodMessage() => <String, dynamic>{
  'startCfi': 'epubcfi(/6/4!/4/2/1:4)',
  'endCfi': 'epubcfi(/6/4!/4/2/1:8)',
  'length': 4,
  'turns': <Map<String, dynamic>>[
    <String, dynamic>{'offset': 2, 'pageStartCfi': 'epubcfi(/6/4!/4/2/1:6)'},
  ],
};

/// [_buildGoodMessage] without [key].
Map<String, dynamic> _buildGoodMessageWithout(String key) =>
    _buildGoodMessage()..remove(key);

/// [_buildGoodMessage] whose one turn lacks [key].
Map<String, dynamic> _buildGoodMessageWithTurnWithout(String key) =>
    _buildGoodMessage()
      ..['turns'] = <Map<String, dynamic>>[
        <String, dynamic>{'offset': 2, 'pageStartCfi': 'epubcfi(/6/4!/4/2/1:6)'}
          ..remove(key),
      ];

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late ReadAloudRepositoryImpl repository;

  setUpAll(() {
    registerFallbackValue(const BridgeMessageDto(route: 'test'));
  });

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    when(() => dataSource.send(any())).thenReturn(null);
    repository = ReadAloudRepositoryImpl(dataSource);
  });

  test('[D1] the sentence to highlight goes to the renderer as its two '
      'positions', () {
    repository.readAloudHighlight(
      startCfi: 'epubcfi(/6/4!/4/2/1:4)',
      endCfi: 'epubcfi(/6/4!/4/2/1:8)',
      elementId: null,
      readFromCfi: null,
    );

    verify(
      () => dataSource.send(
        const BridgeMessageDto(
          route: 'readAloudHighlight',
          data: <String, dynamic>{
            'startCfi': 'epubcfi(/6/4!/4/2/1:4)',
            'endCfi': 'epubcfi(/6/4!/4/2/1:8)',
          },
        ),
      ),
    ).called(1);
  });

  test('[D1] an element to highlight goes to the renderer as its id beside '
      'the sentence positions', () {
    repository.readAloudHighlight(
      startCfi: 'epubcfi(/6/4!/4/2/1:4)',
      endCfi: 'epubcfi(/6/4!/4/2/1:8)',
      elementId: 'p1',
      readFromCfi: null,
    );

    verify(
      () => dataSource.send(
        const BridgeMessageDto(
          route: 'readAloudHighlight',
          data: <String, dynamic>{
            'startCfi': 'epubcfi(/6/4!/4/2/1:4)',
            'endCfi': 'epubcfi(/6/4!/4/2/1:8)',
            'elementId': 'p1',
          },
        ),
      ),
    ).called(1);
  });

  test('[D1] where a voice that reads the rest of a sentence starts goes to '
      'the renderer beside the sentence positions', () {
    repository.readAloudHighlight(
      startCfi: 'epubcfi(/6/4!/4/2/1:4)',
      endCfi: 'epubcfi(/6/4!/4/2/1:8)',
      elementId: null,
      readFromCfi: 'epubcfi(/6/4!/4/2/1:6)',
    );

    verify(
      () => dataSource.send(
        const BridgeMessageDto(
          route: 'readAloudHighlight',
          data: <String, dynamic>{
            'startCfi': 'epubcfi(/6/4!/4/2/1:4)',
            'endCfi': 'epubcfi(/6/4!/4/2/1:8)',
            'readFromCfi': 'epubcfi(/6/4!/4/2/1:6)',
          },
        ),
      ),
    ).called(1);
  });

  test('[D2] taking the highlight off goes to the renderer with no '
      'payload', () {
    repository.readAloudClearHighlight();

    verify(
      () => dataSource.send(
        const BridgeMessageDto(route: 'readAloudClearHighlight'),
      ),
    ).called(1);
  });

  test('[D3] where the sentence turns a page comes back as the entity, turn '
      'for turn', () async {
    final Future<ReadAloudPageTurnsEntity> received =
        repository.onReadAloudPageTurns.first;

    dataSource.addMessage('readAloudPageTurns', <String, dynamic>{
      'startCfi': 'epubcfi(/6/4!/4/2/1:0)',
      'endCfi': 'epubcfi(/6/4!/4/2/1:11)',
      'length': 11,
      'turns': <Map<String, dynamic>>[
        <String, dynamic>{
          'offset': 4,
          'pageStartCfi': 'epubcfi(/6/4!/4/2/1:4)',
        },
        <String, dynamic>{
          'offset': 8,
          'pageStartCfi': 'epubcfi(/6/4!/4/2/1:8)',
        },
      ],
    });

    expect(
      await received,
      const ReadAloudPageTurnsEntity(
        startCfi: 'epubcfi(/6/4!/4/2/1:0)',
        endCfi: 'epubcfi(/6/4!/4/2/1:11)',
        length: 11,
        turns: <ReadAloudPageTurnEntity>[
          ReadAloudPageTurnEntity(
            offset: 4,
            pageStartCfi: 'epubcfi(/6/4!/4/2/1:4)',
          ),
          ReadAloudPageTurnEntity(
            offset: 8,
            pageStartCfi: 'epubcfi(/6/4!/4/2/1:8)',
          ),
        ],
      ),
    );
  });

  test('[D3] a sentence measured nowhere comes back as length 0 with no '
      'turns', () async {
    final Future<ReadAloudPageTurnsEntity> received =
        repository.onReadAloudPageTurns.first;

    dataSource.addMessage('readAloudPageTurns', <String, dynamic>{
      'startCfi': 'epubcfi(/6/4!/4/2/1:4)',
      'endCfi': 'epubcfi(/6/4!/4/2/1:8)',
      'length': 0,
      'turns': <Map<String, dynamic>>[],
    });

    expect(
      await received,
      const ReadAloudPageTurnsEntity(
        startCfi: 'epubcfi(/6/4!/4/2/1:4)',
        endCfi: 'epubcfi(/6/4!/4/2/1:8)',
        length: 0,
        turns: <ReadAloudPageTurnEntity>[],
      ),
    );
  });

  test('[D6] ends when the reader closes', () async {
    final Future<void> ended = expectLater(
      repository.onReadAloudPageTurns,
      emitsDone,
    );

    await dataSource.closeReader();

    await ended;
  });

  test('[D4] a payload that is not an object is dropped', () async {
    final List<ReadAloudPageTurnsEntity> received =
        <ReadAloudPageTurnsEntity>[];
    repository.onReadAloudPageTurns.listen(received.add);

    dataSource.addMessage('readAloudPageTurns', 7);
    await pumpEventQueue();

    expect(received, isEmpty);
  });

  // A message missing a key, or with a key of the wrong type, is out of step
  // with this build: refused like the other malformed replies, never read
  // as "no page turns".
  for (final MapEntry<String, Map<String, dynamic>> row
      in <String, Map<String, dynamic>>{
        'no startCfi': _buildGoodMessageWithout('startCfi'),
        'no endCfi': _buildGoodMessageWithout('endCfi'),
        'no length': _buildGoodMessageWithout('length'),
        'no turns': _buildGoodMessageWithout('turns'),
        'a turn without its offset': _buildGoodMessageWithTurnWithout('offset'),
        'a turn without its pageStartCfi': _buildGoodMessageWithTurnWithout(
          'pageStartCfi',
        ),
        'a length written as text': _buildGoodMessage()..['length'] = '4',
        'a numeric startCfi': _buildGoodMessage()..['startCfi'] = 4,
      }.entries) {
    test('[D4] a message with ${row.key} is skipped, never an event', () async {
      final List<ReadAloudPageTurnsEntity> received =
          <ReadAloudPageTurnsEntity>[];
      final List<Object> errors = <Object>[];
      repository.onReadAloudPageTurns.listen(received.add, onError: errors.add);

      dataSource.addMessage('readAloudPageTurns', row.value);
      await pumpEventQueue();

      expect(received, isEmpty);
      expect(errors, isEmpty);
    });
  }
}
