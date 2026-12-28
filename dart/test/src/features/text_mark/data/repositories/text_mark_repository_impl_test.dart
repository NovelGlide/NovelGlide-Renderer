import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_color_css_extension.dart';
import 'package:novel_glide_renderer/src/features/text_mark/data/repositories/text_mark_repository_impl.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late TextMarkRepositoryImpl repository;

  setUpAll(() {
    registerFallbackValue(const BridgeMessageDto(route: 'fallback'));
  });

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = TextMarkRepositoryImpl(dataSource);
  });

  group('TextMarkRepositoryImpl', () {
    test('[S16] [S4] pageColor sends setPageColor with the ARGB colour as CSS '
        'rgba', () {
      repository.pageColor = 0xFF121212;

      verify(
        () => dataSource.send(
          const BridgeMessageDto(
            route: 'setPageColor',
            data: 'rgba(18.0, 18.0, 18.0, 1.0)',
          ),
        ),
      ).called(1);
    });

    test('markOutlineColor sends the colour as CSS', () {
      repository.markOutlineColor = 0xFF102030;

      final BridgeMessageDto captured =
          verify(() => dataSource.send(captureAny())).captured.single
              as BridgeMessageDto;

      expect(captured.route, equals('setMarkOutlineColor'));
      expect(captured.data, equals(const Color(0xFF102030).toCssRgba()));
    });

    test('TC-WVDS-PMR-1 [Scenario]: a `pageMarksRepainted` message emits on '
        'onPageMarksRepainted and on nothing else', () async {
      final List<String> emitted = <String>[];
      repository.onPageMarksRepainted.listen((void _) => emitted.add('marks'));

      dataSource
        ..addMessage('layoutSettled')
        ..addMessage('pageMarksRepainted');
      await pumpEventQueue();

      expect(emitted, <String>['marks']);
    });

    test('every stream ends when the reader closes', () async {
      final List<Stream<Object?>> streams = <Stream<Object?>>[
        repository.onPageMarksRepainted,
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
