import 'dart:async';
import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/data/repositories/screen_reader_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_page_entity.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_entity.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_kind_enum.dart';

import '../../../../../helpers/reader_mocks.dart';

/// `ScreenReaderRepositoryImpl`: what the page is told of the screen reader, and
/// what of its pages reaches the app.
///
/// Techniques: state transitions (the page ready or not, loaded again),
/// equivalence partitioning (a message that can be read, one that can't).
void main() {
  late MockBridgeWebViewDataSource dataSource;
  late ScreenReaderRepositoryImpl repository;

  setUpAll(
    () => registerFallbackValue(const BridgeMessageDto(route: '', data: null)),
  );

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = ScreenReaderRepositoryImpl(dataSource);
  });

  BridgeMessageDto buildOnMessage({required bool isOn}) => BridgeMessageDto(
    route: 'setScreenReaderOn',
    data: <String, bool>{'isOn': isOn},
  );

  Future<void> loadPage() async {
    dataSource.addMessage('channelReady', null);
    await pumpEventQueue();
  }

  List<Object?> listSent() =>
      verify(() => dataSource.send(captureAny())).captured;

  test(
    'the page hears of a screen reader once it is ready, and again each time it '
    'is loaded',
    () async {
      repository.setScreenReaderOn(isOn: true);
      verifyNever(() => dataSource.send(any()));

      await loadPage();
      await loadPage();

      expect(listSent(), <Object?>[
        buildOnMessage(isOn: true),
        buildOnMessage(isOn: true),
      ]);
    },
  );

  test('with none on, a page hears nothing', () async {
    await loadPage();

    verifyNever(() => dataSource.send(any()));
  });

  test('a page that is ready hears of each change, once', () async {
    await loadPage();

    repository
      ..setScreenReaderOn(isOn: true)
      ..setScreenReaderOn(isOn: true)
      ..setScreenReaderOn(isOn: false);

    expect(listSent(), <Object?>[
      buildOnMessage(isOn: true),
      buildOnMessage(isOn: false),
    ]);
  });

  test('a piece is pressed by its key', () {
    repository.press('1:0/2:link:0');

    expect(listSent(), <Object?>[
      const BridgeMessageDto(
        route: 'pressScreenReaderPiece',
        data: <String, String>{'key': '1:0/2:link:0'},
      ),
    ]);
  });

  Map<String, dynamic> buildPage(Object? kind) => <String, dynamic>{
    'offset': -1,
    'sectionIndex': 2,
    'page': 3,
    'pieces': <Map<String, dynamic>>[
      <String, dynamic>{
        'key': 'k',
        'kind': kind,
        'text': '漢',
        'language': 'ja',
        'left': -10,
        'top': 20.5,
        'width': 30,
        'height': 40,
      },
    ],
  };

  ScreenReaderPageEntity buildPageEntity(ScreenReaderPieceKindEnum kind) =>
      ScreenReaderPageEntity(
        offset: -1,
        sectionIndex: 2,
        page: 3,
        pieces: <ScreenReaderPieceEntity>[
          ScreenReaderPieceEntity(
            key: 'k',
            kind: kind,
            text: '漢',
            language: 'ja',
            rect: const Rect.fromLTWH(-10, 20.5, 30, 40),
          ),
        ],
      );

  test(
    'the pages arrive with their pieces, one of a kind unknown here as text, '
    'and a message that cannot be read is dropped',
    () async {
      final List<List<ScreenReaderPageEntity>> received =
          <List<ScreenReaderPageEntity>>[];
      final StreamSubscription<List<ScreenReaderPageEntity>> subscription =
          repository.onPagesChanged.listen(received.add);

      dataSource
        ..addMessage('screenReaderPages', <String, dynamic>{'pages': 1})
        ..addMessage('screenReaderPages', <String, dynamic>{
          'pages': <Map<String, dynamic>>[buildPage('link'), buildPage('map')],
        });
      await pumpEventQueue();
      await subscription.cancel();

      expect(received, <List<ScreenReaderPageEntity>>[
        <ScreenReaderPageEntity>[
          buildPageEntity(ScreenReaderPieceKindEnum.link),
          buildPageEntity(ScreenReaderPieceKindEnum.text),
        ],
      ]);
    },
  );
}
