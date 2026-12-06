import 'dart:typed_data';

import 'package:novel_glide_renderer/src/reader/data/data_sources/reader_webview_data_source.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_snapshot_repository.dart';

class ReaderSnapshotRepositoryImpl implements ReaderSnapshotRepository {
  ReaderSnapshotRepositoryImpl(this._dataSource);

  final ReaderWebViewDataSource _dataSource;

  @override
  Future<Uint8List?> captureViewportSnapshot() {
    return _dataSource.captureViewportSnapshot();
  }
}
