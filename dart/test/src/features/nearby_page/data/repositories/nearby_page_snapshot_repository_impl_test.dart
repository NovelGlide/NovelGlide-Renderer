import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/nearby_page/data/repositories/nearby_page_snapshot_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/nearby_page/domain/entities/nearby_page_picture_entity.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late MockWebViewSnapshotDataSource mockSnapshotDataSource;
  late NearbyPageSnapshotRepositoryImpl repository;

  /// Every message sent to the renderer, in order.
  late List<BridgeMessageDto> sentMessages;

  setUpAll(() {
    TestWidgetsFlutterBinding.ensureInitialized();
    registerFallbackValue(const BridgeMessageDto(route: 'fallback'));
  });

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    mockSnapshotDataSource = MockWebViewSnapshotDataSource();
    sentMessages = <BridgeMessageDto>[];
    when(() => dataSource.send(any())).thenAnswer((Invocation call) {
      sentMessages.add(call.positionalArguments.first as BridgeMessageDto);
    });
    repository = NearbyPageSnapshotRepositoryImpl(
      dataSource,
      mockSnapshotDataSource,
    );
  });

  group('NearbyPageSnapshotRepositoryImpl.captureViewportSnapshot', () {
    test('a platform with no native side has no picture', () async {
      expect(await repository.captureViewportSnapshot(), isNull);
      verifyNever(
        () => mockSnapshotDataSource.takeSnapshot(
          webViewIdentifier: any(named: 'webViewIdentifier'),
        ),
      );
    });

    test('the picture is the one the WebView draws', () async {
      when(() => dataSource.webViewIdentifier).thenReturn(8);
      final ui.Image picture = await createTestImage(cache: false);
      addTearDown(picture.dispose);
      when(
        () => mockSnapshotDataSource.takeSnapshot(webViewIdentifier: 8),
      ).thenAnswer((_) async => picture);

      expect(await repository.captureViewportSnapshot(), same(picture));
    });

    test('a picture that could not be taken is null', () async {
      when(() => dataSource.webViewIdentifier).thenReturn(9);
      when(
        () => mockSnapshotDataSource.takeSnapshot(webViewIdentifier: 9),
      ).thenAnswer((_) async => null);

      expect(await repository.captureViewportSnapshot(), isNull);
    });

    test('a picture that lands after the reader closed is let go of', () async {
      when(() => dataSource.webViewIdentifier).thenReturn(10);
      final Completer<ui.Image?> pictureCompleter = Completer<ui.Image?>();
      when(
        () => mockSnapshotDataSource.takeSnapshot(webViewIdentifier: 10),
      ).thenAnswer((_) => pictureCompleter.future);

      final Future<ui.Image?> taking = repository.captureViewportSnapshot();
      await dataSource.closeReader();
      final ui.Image picture = await createTestImage(cache: false);
      pictureCompleter.complete(picture);

      expect(await taking, isNull);
      expect(picture.clone, throwsStateError);
    });
  });

  group('NearbyPageSnapshotRepositoryImpl.captureNearbyPage', () {
    const int webViewIdentifier = 11;

    /// The pictures the WebView is asked for and has not taken yet, in order.
    late List<Completer<ui.Image?>> pictures;

    setUp(() {
      when(() => dataSource.webViewIdentifier).thenReturn(webViewIdentifier);
      pictures = <Completer<ui.Image?>>[];
      when(
        () => mockSnapshotDataSource.takeSnapshot(
          webViewIdentifier: webViewIdentifier,
        ),
      ).thenAnswer((_) {
        final Completer<ui.Image?> picture = Completer<ui.Image?>();
        pictures.add(picture);
        return picture.future;
      });
    });

    Future<ui.Image> buildPicture() async {
      final ui.Image picture = await createTestImage(cache: false);
      addTearDown(picture.dispose);
      return picture;
    }

    BridgeMessageDto showCall(String requestId, int pageOffset) =>
        BridgeMessageDto(
          route: 'showNearbyPage',
          data: <String, dynamic>{
            'requestId': requestId,
            'pageOffset': pageOffset,
          },
        );

    BridgeMessageDto hideCall(String requestId) => BridgeMessageDto(
      route: 'hideNearbyPage',
      data: <String, dynamic>{'requestId': requestId},
    );

    void answerShown(String requestId) {
      dataSource.addMessage('nearbyPageShown', <String, dynamic>{
        'requestId': requestId,
        'sectionCfi': 'epubcfi(/6/8)',
        'chapterCurrentPage': 2,
      });
    }

    void answerMissing(String requestId) {
      dataSource.addMessage('nearbyPageShown', <String, dynamic>{
        'requestId': requestId,
        'sectionCfi': null,
        'chapterCurrentPage': null,
      });
    }

    void answerHidden(String requestId) {
      dataSource.addMessage('nearbyPageHidden', <String, dynamic>{
        'requestId': requestId,
      });
    }

    test('the page is shown, photographed and put away, in that order, and '
        'answered only once the page in view is back', () async {
      NearbyPagePictureEntity? page;
      bool isDone = false;
      Future<void> capture() async {
        page = await repository.captureNearbyPage(-2);
        isDone = true;
      }

      unawaited(capture());
      await pumpEventQueue();
      expect(sentMessages, <BridgeMessageDto>[showCall('1', -2)]);
      expect(pictures, isEmpty);

      answerShown('1');
      await pumpEventQueue();
      expect(pictures, hasLength(1));
      expect(sentMessages, hasLength(1));

      final ui.Image picture = await buildPicture();
      pictures.single.complete(picture);
      await pumpEventQueue();
      expect(sentMessages, <BridgeMessageDto>[
        showCall('1', -2),
        hideCall('2'),
      ]);
      expect(isDone, isFalse);

      answerHidden('2');
      await pumpEventQueue();
      expect(isDone, isTrue);
      expect(page!.sectionCfi, 'epubcfi(/6/8)');
      expect(page!.chapterCurrentPage, 2);
      expect(page!.picture, same(picture));
    });

    test('with no page to show there is no picture and nothing to put '
        'away', () async {
      final Future<NearbyPagePictureEntity?> page = repository
          .captureNearbyPage(1);
      await pumpEventQueue();
      answerMissing('1');

      expect(await page, isNull);
      expect(pictures, isEmpty);
      expect(sentMessages, <BridgeMessageDto>[showCall('1', 1)]);
    });

    test('a page that could not be photographed is put away all the '
        'same', () async {
      final Future<NearbyPagePictureEntity?> page = repository
          .captureNearbyPage(1);
      await pumpEventQueue();
      answerShown('1');
      await pumpEventQueue();
      pictures.single.complete(null);
      await pumpEventQueue();
      answerHidden('2');

      expect(await page, isNull);
      expect(sentMessages.last, hideCall('2'));
    });

    test('a reply to another request, or one that names none, answers '
        'nothing', () async {
      bool isDone = false;
      Future<void> capture() async {
        await repository.captureNearbyPage(1);
        isDone = true;
      }

      unawaited(capture());
      await pumpEventQueue();

      answerShown('9');
      dataSource.addMessage('nearbyPageShown');
      dataSource.addMessage('nearbyPageShown', <String, dynamic>{});
      await pumpEventQueue();

      expect(isDone, isFalse);
      expect(pictures, isEmpty);
    });

    test('asked for twice at once, the second page is shown after the first is '
        'put away', () async {
      final Future<NearbyPagePictureEntity?> first = repository
          .captureNearbyPage(1);
      final Future<NearbyPagePictureEntity?> second = repository
          .captureNearbyPage(2);
      await pumpEventQueue();
      expect(sentMessages, <BridgeMessageDto>[showCall('1', 1)]);

      answerMissing('1');
      expect(await first, isNull);
      await pumpEventQueue();
      expect(sentMessages.last, showCall('2', 2));
      answerMissing('2');
      expect(await second, isNull);
    });

    test('a picture of the page in view calls off a page not shown yet, and is '
        'taken once that has ended', () async {
      final Future<NearbyPagePictureEntity?> page = repository
          .captureNearbyPage(1);
      await pumpEventQueue();

      final Future<ui.Image?> viewport = repository.captureViewportSnapshot();
      await pumpEventQueue();
      expect(sentMessages, <BridgeMessageDto>[showCall('1', 1), hideCall('2')]);
      expect(pictures, isEmpty);

      answerMissing('1');
      answerHidden('2');
      expect(await page, isNull);
      await pumpEventQueue();
      expect(pictures, hasLength(1));
      final ui.Image picture = await buildPicture();
      pictures.single.complete(picture);
      expect(await viewport, same(picture));
    });

    test('a page called off that was shown all the same is put away without a '
        'picture', () async {
      final Future<NearbyPagePictureEntity?> page = repository
          .captureNearbyPage(1);
      await pumpEventQueue();
      final Future<ui.Image?> viewport = repository.captureViewportSnapshot();
      await pumpEventQueue();

      answerShown('1');
      answerHidden('2');
      await pumpEventQueue();
      expect(pictures, isEmpty);
      expect(sentMessages.last, hideCall('3'));

      answerHidden('3');
      expect(await page, isNull);
      await pumpEventQueue();
      pictures.single.complete(null);
      expect(await viewport, isNull);
    });

    test('a page already shown is not called off: the picture of the page in '
        'view waits for it', () async {
      final Future<NearbyPagePictureEntity?> page = repository
          .captureNearbyPage(1);
      await pumpEventQueue();
      answerShown('1');
      await pumpEventQueue();

      final Future<ui.Image?> viewport = repository.captureViewportSnapshot();
      await pumpEventQueue();
      expect(sentMessages, hasLength(1));
      expect(pictures, hasLength(1));

      pictures.first.complete(await buildPicture());
      await pumpEventQueue();
      answerHidden('2');
      expect(await page, isNotNull);
      await pumpEventQueue();
      expect(pictures, hasLength(2));
      pictures.last.complete(null);
      expect(await viewport, isNull);
    });

    for (final bool isPictureFailing in <bool>[false, true]) {
      test(
        'the app leaving puts the page away at once, and a late '
        '${isPictureFailing ? 'failure is dropped' : 'picture is released'}',
        () async {
          final Future<NearbyPagePictureEntity?> page = repository
              .captureNearbyPage(1);
          await pumpEventQueue();
          answerShown('1');
          await pumpEventQueue();

          final TestWidgetsFlutterBinding binding =
              TestWidgetsFlutterBinding.instance;
          addTearDown(binding.resetInternalState);
          <AppLifecycleState>[
            AppLifecycleState.inactive,
            AppLifecycleState.hidden,
            AppLifecycleState.paused,
            AppLifecycleState.hidden,
          ].forEach(binding.handleAppLifecycleStateChanged);
          await pumpEventQueue();
          expect(sentMessages.last, hideCall('2'));
          answerHidden('2');
          expect(await page, isNull);

          final ui.Image picture = await buildPicture();
          final ui.Image latePicture = picture.clone();
          if (isPictureFailing) {
            pictures.single.completeError(StateError('gone'));
          } else {
            pictures.single.complete(latePicture);
          }
          await pumpEventQueue();
          if (isPictureFailing) {
            latePicture.dispose();
          } else {
            expect(latePicture.clone, throwsStateError);
          }
        },
      );
    }

    test('the app having left before the page is shown puts it away without '
        'a picture', () async {
      final Future<NearbyPagePictureEntity?> page = repository
          .captureNearbyPage(1);
      await pumpEventQueue();
      final TestWidgetsFlutterBinding binding =
          TestWidgetsFlutterBinding.instance;
      addTearDown(binding.resetInternalState);
      <AppLifecycleState>[
        AppLifecycleState.inactive,
        AppLifecycleState.hidden,
      ].forEach(binding.handleAppLifecycleStateChanged);

      answerShown('1');
      await pumpEventQueue();
      expect(sentMessages.last, hideCall('2'));
      answerHidden('2');

      expect(await page, isNull);
      expect(pictures, isEmpty);
    });

    test('a picture that fails puts the page away and tells of the '
        'failure', () async {
      final Future<NearbyPagePictureEntity?> page = repository
          .captureNearbyPage(1);
      final Future<void> failure = expectLater(page, throwsStateError);
      await pumpEventQueue();
      answerShown('1');
      await pumpEventQueue();
      pictures.single.completeError(StateError('gone'));
      await pumpEventQueue();
      expect(sentMessages.last, hideCall('2'));
      answerHidden('2');
      await failure;
    });

    test('the page reloading before it answers ends the request', () async {
      final Future<NearbyPagePictureEntity?> page = repository
          .captureNearbyPage(1);
      await pumpEventQueue();

      dataSource.addPageGone();

      expect(await page, isNull);
    });

    test('the reader closing before the page is shown ends the '
        'request', () async {
      final Future<NearbyPagePictureEntity?> page = repository
          .captureNearbyPage(1);
      await pumpEventQueue();

      await dataSource.closeReader();

      expect(await page, isNull);
      expect(await repository.captureNearbyPage(1), isNull);
      expect(sentMessages, hasLength(1));
    });

    test('the reader closing while the page is put away lets go of the '
        'picture', () async {
      final Future<NearbyPagePictureEntity?> page = repository
          .captureNearbyPage(1);
      await pumpEventQueue();
      answerShown('1');
      await pumpEventQueue();
      final ui.Image picture = await createTestImage(cache: false);
      pictures.single.complete(picture);
      await pumpEventQueue();

      await dataSource.closeReader();

      expect(await page, isNull);
      expect(picture.clone, throwsStateError);
    });
  });
}
