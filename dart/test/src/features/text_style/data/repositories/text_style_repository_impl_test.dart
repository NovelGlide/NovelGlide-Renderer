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
      'TC-RCWV-31 [EP]: the lineHeight setter forwards the double as-is',
      () {
        repository.lineHeight = 1.75;

        verify(
          () => dataSource.send(
            const BridgeMessageDto(route: 'setLineHeight', data: 1.75),
          ),
        ).called(1);
      },
    );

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
