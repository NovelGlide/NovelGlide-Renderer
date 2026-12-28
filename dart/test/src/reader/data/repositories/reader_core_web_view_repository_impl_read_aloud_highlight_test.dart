// The read-aloud highlight messages between the repository and the renderer:
// `readAloudHighlight` and `readAloudClearHighlight` out, `readAloudPageTurns`
// back.
//
// A tag in a test name names the behaviour it pins:
// - [D1] readAloudHighlight sends the sentence's two positions under the
//   keys startCfi and endCfi, and an element's id under elementId only when
//   there is one.
// - [D2] readAloudClearHighlight sends the route with no payload.
// - [D3] onReadAloudPageTurns gives each message as
//   ReaderReadAloudPageTurnsEntity.
// - [D6] onReadAloudPageTurns ends when the reader closes.
//
// Technique: contract (one literal message per route).

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turn_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turns_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_core_web_view_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turn_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turns_entity.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../../../helpers/reader_mocks.dart';

class _MockWebViewController extends Mock implements WebViewController {}

void main() {
  late MockReaderWebViewDataSource dataSource;
  late ReaderCoreWebViewRepositoryImpl repository;

  setUpAll(() {
    registerFallbackValue(const ReaderWebMessageDto(route: 'test'));
  });

  setUp(() {
    dataSource = MockReaderWebViewDataSource();
    when(() => dataSource.send(any())).thenReturn(null);
    repository = ReaderCoreWebViewRepositoryImpl(
      _MockWebViewController(),
      dataSource,
      MockReaderServerRepository(),
    );
  });

  tearDown(() async {
    await dataSource.onReadAloudPageTurnsController.close();
  });

  test('[D1] the sentence to highlight goes to the renderer as its two '
      'positions', () {
    repository.readAloudHighlight(
      startCfi: 'epubcfi(/6/4!/4/2/1:4)',
      endCfi: 'epubcfi(/6/4!/4/2/1:8)',
      elementId: null,
    );

    verify(
      () => dataSource.send(
        const ReaderWebMessageDto(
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
    );

    verify(
      () => dataSource.send(
        const ReaderWebMessageDto(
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

  test('[D2] taking the highlight off goes to the renderer with no '
      'payload', () {
    repository.readAloudClearHighlight();

    verify(
      () => dataSource.send(
        const ReaderWebMessageDto(route: 'readAloudClearHighlight'),
      ),
    ).called(1);
  });

  test('[D3] where the sentence turns a page comes back as the entity, turn '
      'for turn', () async {
    final Future<ReaderReadAloudPageTurnsEntity> received =
        repository.onReadAloudPageTurns.first;

    dataSource.onReadAloudPageTurnsController.add(
      const ReaderReadAloudPageTurnsDto(
        startCfi: 'epubcfi(/6/4!/4/2/1:0)',
        endCfi: 'epubcfi(/6/4!/4/2/1:11)',
        length: 11,
        turns: <ReaderReadAloudPageTurnDto>[
          ReaderReadAloudPageTurnDto(
            offset: 4,
            pageStartCfi: 'epubcfi(/6/4!/4/2/1:4)',
          ),
          ReaderReadAloudPageTurnDto(
            offset: 8,
            pageStartCfi: 'epubcfi(/6/4!/4/2/1:8)',
          ),
        ],
      ),
    );

    expect(
      await received,
      const ReaderReadAloudPageTurnsEntity(
        startCfi: 'epubcfi(/6/4!/4/2/1:0)',
        endCfi: 'epubcfi(/6/4!/4/2/1:11)',
        length: 11,
        turns: <ReaderReadAloudPageTurnEntity>[
          ReaderReadAloudPageTurnEntity(
            offset: 4,
            pageStartCfi: 'epubcfi(/6/4!/4/2/1:4)',
          ),
          ReaderReadAloudPageTurnEntity(
            offset: 8,
            pageStartCfi: 'epubcfi(/6/4!/4/2/1:8)',
          ),
        ],
      ),
    );
  });

  test('[D3] a sentence measured nowhere comes back as length 0 with no '
      'turns', () async {
    final Future<ReaderReadAloudPageTurnsEntity> received =
        repository.onReadAloudPageTurns.first;

    dataSource.onReadAloudPageTurnsController.add(
      const ReaderReadAloudPageTurnsDto(
        startCfi: 'epubcfi(/6/4!/4/2/1:4)',
        endCfi: 'epubcfi(/6/4!/4/2/1:8)',
        length: 0,
        turns: <ReaderReadAloudPageTurnDto>[],
      ),
    );

    expect(
      await received,
      const ReaderReadAloudPageTurnsEntity(
        startCfi: 'epubcfi(/6/4!/4/2/1:4)',
        endCfi: 'epubcfi(/6/4!/4/2/1:8)',
        length: 0,
        turns: <ReaderReadAloudPageTurnEntity>[],
      ),
    );
  });

  test('[D6] ends when the reader closes the data source\'s stream', () async {
    final Future<void> ended = expectLater(
      repository.onReadAloudPageTurns,
      emitsDone,
    );

    await dataSource.onReadAloudPageTurnsController.close();

    await ended;
  });
}
