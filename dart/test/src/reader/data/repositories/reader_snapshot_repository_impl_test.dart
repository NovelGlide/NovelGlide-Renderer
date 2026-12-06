import 'dart:typed_data';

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
    // Technique: Scenario. Pure passthrough — the data source's PNG bytes
    // must reach the caller verbatim.
    test('should delegate to dataSource.captureViewportSnapshot() and return '
        'its bytes', () async {
      final Uint8List bytes = Uint8List.fromList(<int>[9, 8, 7]);
      when(
        () => mockDataSource.captureViewportSnapshot(),
      ).thenAnswer((_) async => bytes);

      final Uint8List? result = await repository.captureViewportSnapshot();

      expect(result, same(bytes));
      verify(() => mockDataSource.captureViewportSnapshot()).called(1);
    });

    // Technique: Boundary — `null` (off-iOS / unresolved platform view /
    // failed native capture) must pass through unmodified.
    test('should pass a null result through unmodified (off-iOS / failed '
        'capture)', () async {
      when(
        () => mockDataSource.captureViewportSnapshot(),
      ).thenAnswer((_) async => null);

      final Uint8List? result = await repository.captureViewportSnapshot();

      expect(result, isNull);
    });
  });
}
