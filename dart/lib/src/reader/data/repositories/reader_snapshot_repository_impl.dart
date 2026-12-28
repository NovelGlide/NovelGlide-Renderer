import 'dart:ui' as ui;

import 'package:novel_glide_renderer/src/reader/data/data_sources/reader_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_nearby_page_picture_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_snapshot_repository.dart';

class ReaderSnapshotRepositoryImpl implements ReaderSnapshotRepository {
  ReaderSnapshotRepositoryImpl(this._dataSource);

  final ReaderWebViewDataSource _dataSource;

  @override
  Future<ui.Image?> captureViewportSnapshot() {
    return _dataSource.captureViewportSnapshot();
  }

  @override
  Future<ReaderNearbyPagePictureEntity?> captureNearbyPage(int pageOffset) {
    return _dataSource.captureNearbyPage(pageOffset);
  }
}
