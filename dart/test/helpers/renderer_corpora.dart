import 'dart:io';

/// Finds the corpora the renderer's tests and this package's tests are both
/// held to: the repository's `test/fixtures/`, one copy for the two halves of
/// the bridge.
///
/// `flutter test` runs from the package root (`dart/`), for a single file
/// and for the whole suite alike, so the folder is one level up.
class RendererCorpora {
  static const String _fixturesPath = '../test/fixtures';

  /// The corpus file at [relativePath] under the repository's `test/fixtures/`.
  File openFile(String relativePath) {
    return File('$_fixturesPath/$relativePath');
  }
}
