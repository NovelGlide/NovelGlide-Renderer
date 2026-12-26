import 'dart:ui' as ui;

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_snapshot_repository_impl.dart';

import '../../../../helpers/reader_mocks.dart';

void main() {
  late MockReaderWebViewDataSource mockDataSource;
  late ReaderSnapshotRepositoryImpl repository;

  setUp(() {
    mockDataSource = MockReaderWebViewDataSource();
    repository = ReaderSnapshotRepositoryImpl(mockDataSource);
  });

  group('ReaderSnapshotRepositoryImpl', () {
    test('the picture is the one the WebView took', () async {
      final ui.Image picture = await createTestImage(cache: false);
      addTearDown(picture.dispose);
      when(
        () => mockDataSource.captureViewportSnapshot(),
      ).thenAnswer((_) async => picture);

      final ui.Image? result = await repository.captureViewportSnapshot();

      expect(result, same(picture));
      verify(() => mockDataSource.captureViewportSnapshot()).called(1);
    });

    test('a picture that could not be taken is null', () async {
      when(
        () => mockDataSource.captureViewportSnapshot(),
      ).thenAnswer((_) async => null);

      final ui.Image? result = await repository.captureViewportSnapshot();

      expect(result, isNull);
    });
  });
}
