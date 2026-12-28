import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/image_tap/data/repositories/image_tap_repository_impl.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;
  late ImageTapRepositoryImpl repository;

  setUp(() {
    dataSource = MockBridgeWebViewDataSource();
    repository = ImageTapRepositoryImpl(dataSource);
  });

  group('ImageTapRepositoryImpl', () {
    test(
      'TC-WVDS-MAP-9 [Scenario]: `imageClick` emits the tapped image src',
      () async {
        final Future<String> received = repository.onImageClick.first;

        dataSource.addMessage('imageClick', <String, dynamic>{
          'src': 'images/cover.jpg',
        });

        expect(await received, 'images/cover.jpg');
      },
    );

    test('TC-WVDS-MAP-10 [EG]: an `imageClick` with no `src` is dropped, and a '
        'later well-formed one still lands', () async {
      final List<String> received = <String>[];
      final StreamSubscription<String> sub = repository.onImageClick.listen(
        received.add,
      );

      dataSource.addMessage('imageClick', <String, dynamic>{'src': null});
      await pumpEventQueue();
      expect(received, isEmpty);

      dataSource.addMessage('imageClick', <String, dynamic>{'src': 'a.png'});
      await pumpEventQueue();
      expect(received, <String>['a.png']);
      await sub.cancel();
    });

    test('every stream ends when the reader closes', () async {
      final List<Stream<Object?>> streams = <Stream<Object?>>[
        repository.onImageClick,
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
