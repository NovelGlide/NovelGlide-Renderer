import 'dart:async';
import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_color_css_extension.dart';
import 'package:novel_glide_renderer/src/features/text_style/data/repositories/text_style_repository_impl.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late TextStyleRepositoryImpl repository;

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = TextStyleRepositoryImpl(dataSource);
  });

  group('TextStyleRepositoryImpl', () {
    test('TC-RCWV-28 [EP]: the fontColor setter converts the ARGB int to a CSS '
        'rgba string', () {
      repository.fontColor = 0xFF102030;

      verify(
        () => dataSource.send(
          BridgeMessageDto(
            route: 'setFontColor',
            data: const Color(0xFF102030).toCssRgba(),
          ),
        ),
      ).called(1);
    });

    // Boundary: fully transparent black exercises the alpha channel, which a
    // conversion that only carried RGB would silently drop.
    test(
      'TC-RCWV-29 [Boundary]: the fontColor setter carries the alpha channel '
      'through the CSS conversion',
      () {
        repository.fontColor = 0x00000000;

        verify(
          () => dataSource.send(
            BridgeMessageDto(
              route: 'setFontColor',
              data: const Color(0x00000000).toCssRgba(),
            ),
          ),
        ).called(1);
      },
    );

    test('TC-RCWV-30 [EP]: the fontSize setter forwards the double as-is', () {
      repository.fontSize = 18.5;

      verify(
        () => dataSource.send(
          const BridgeMessageDto(route: 'setFontSize', data: 18.5),
        ),
      ).called(1);
    });

    test(
      'TC-RCWV-31 [EP]: the lineHeightScale setter forwards the double as-is',
      () {
        repository.lineHeightScale = 1.75;

        verify(
          () => dataSource.send(
            const BridgeMessageDto(route: 'setLineHeightScale', data: 1.75),
          ),
        ).called(1);
      },
    );

    // The bridge's JSON gives a whole number back as an int.
    test('onSetMinLineHeightScale gives the least scale of the section in '
        'view as a double, a whole number too', () async {
      final List<double> received = <double>[];
      final StreamSubscription<double> sub = repository.onSetMinLineHeightScale
          .listen(received.add);

      dataSource.addMessage('setMinLineHeightScale', <String, dynamic>{
        'minLineHeightScale': 0.7,
      });
      dataSource.addMessage('setMinLineHeightScale', <String, dynamic>{
        'minLineHeightScale': 1,
      });
      await pumpEventQueue();

      expect(received, <double>[0.7, 1.0]);
      await sub.cancel();
    });

    test('TC-RCWV-32 [Decision table]: the justified setter forwards true and '
        'false as distinct payloads', () {
      repository.justified = true;
      repository.justified = false;

      verify(
        () => dataSource.send(
          const BridgeMessageDto(route: 'setJustified', data: true),
        ),
      ).called(1);
      verify(
        () => dataSource.send(
          const BridgeMessageDto(route: 'setJustified', data: false),
        ),
      ).called(1);
    });
  });
}
