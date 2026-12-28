import 'dart:ui' as ui;

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_snapshot_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_nearby_page_picture_entity.dart';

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

    test('a nearby page is the one the WebView took at that offset', () async {
      final ui.Image picture = await createTestImage(cache: false);
      addTearDown(picture.dispose);
      final ReaderNearbyPagePictureEntity page = ReaderNearbyPagePictureEntity(
        sectionCfi: 'epubcfi(/6/4)',
        chapterCurrentPage: 3,
        picture: picture,
      );
      when(
        () => mockDataSource.captureNearbyPage(-2),
      ).thenAnswer((_) async => page);

      expect(await repository.captureNearbyPage(-2), same(page));
    });
  });
}
