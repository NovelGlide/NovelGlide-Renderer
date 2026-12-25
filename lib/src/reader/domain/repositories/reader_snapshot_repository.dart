import 'dart:typed_data';

/// Captures the reader WebView's visible viewport as PNG bytes for the
/// page-turn animation. Returns `null` when no native snapshot is available
/// (off iOS, or the platform view can't be resolved) — the animator then
/// falls back to the Flutter-layer `RepaintBoundary.toImage()` path.
abstract class ReaderSnapshotRepository {
  Future<Uint8List?> captureViewportSnapshot();
}
