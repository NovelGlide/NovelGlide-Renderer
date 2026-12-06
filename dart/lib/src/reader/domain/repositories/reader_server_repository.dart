abstract class ReaderServerRepository {
  /// Starts serving the EPUB file at [bookPath] to the renderer and returns
  /// the URL of the renderer page.
  Future<Uri> start(String bookPath);

  Future<void> stop();
}
