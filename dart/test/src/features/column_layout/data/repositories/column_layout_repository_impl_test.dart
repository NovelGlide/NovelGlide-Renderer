import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/column_layout/data/repositories/column_layout_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late ColumnLayoutRepositoryImpl repository;

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = ColumnLayoutRepositoryImpl(dataSource);
  });

  group('ColumnLayoutRepositoryImpl', () {
    // `spreadMode` is the one setter whose only other observation route is
    // indirect — through the `ready` handshake's `_onRendererReady`, where
    // it is pinned by `verifyInOrder` (relative order only, no count). This
    // is its direct row, matching how `justified` is
    // pinned: the enum is wire-encoded to its bridge code under a {mode: …}
    // payload, and the two values are distinguishable — a setter that
    // hardcoded one arm, or dropped the send, fails here.
    test(
      'TC-RCWV-59 [Decision table]: the spreadMode setter wire-encodes each '
      'ColumnLayoutSpreadModeEnum to its bridge code under a {mode: …} payload',
      () {
        repository.spreadMode = ColumnLayoutSpreadModeEnum.spread;
        repository.spreadMode = ColumnLayoutSpreadModeEnum.single;

        verify(
          () => dataSource.send(
            const BridgeMessageDto(
              route: 'setSpreadMode',
              data: <String, dynamic>{'mode': 'spread'},
            ),
          ),
        ).called(1);
        verify(
          () => dataSource.send(
            const BridgeMessageDto(
              route: 'setSpreadMode',
              data: <String, dynamic>{'mode': 'single'},
            ),
          ),
        ).called(1);
      },
    );

    test('TC-RCWV-34 [EP]: the maxInlineSize setter wraps the pixel count in a '
        '{pixels: n} payload', () {
      repository.maxInlineSize = 720;

      verify(
        () => dataSource.send(
          const BridgeMessageDto(
            route: 'setMaxInlineSize',
            data: <String, dynamic>{'pixels': 720},
          ),
        ),
      ).called(1);
    });

    // Boundary: a zero-width contract space (the reader laid out before the
    // first real constraint) still has to reach the renderer as 0 rather
    // than being coerced to a default.
    test(
      'TC-RCWV-35 [Boundary]: the maxInlineSize setter forwards 0 unchanged',
      () {
        repository.maxInlineSize = 0;

        verify(
          () => dataSource.send(
            const BridgeMessageDto(
              route: 'setMaxInlineSize',
              data: <String, dynamic>{'pixels': 0},
            ),
          ),
        ).called(1);
      },
    );
  });
}
