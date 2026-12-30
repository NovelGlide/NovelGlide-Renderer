import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';

/// Opens a book in the renderer and closes it again. Each feature of the open
/// book has a repository of its own.
abstract class ReaderCoreRepository {
  /// Opens the EPUB file at [bookPath] in the renderer, at [cfi], or else at
  /// [pageIdentifier]: a content document's URL from the container's root, as
  /// the book writes it (`OEBPS/ch%201.xhtml#p2`), or its bare file name,
  /// decoded, as the oldest bookmarks hold. Where the file has no such place,
  /// the book opens at the file's first page; where the book has no such file,
  /// at the book's. `PageNavigationRepository.onNavigationFailed` tells of
  /// both.
  ///
  /// [formulaErrorText] stands in for a formula the renderer can't draw, in the
  /// app's language. [openFormulaLabel] and [openTableLabel] are what a screen
  /// reader calls the icon that opens a formula, and a table, too wide for the
  /// page.
  Future<void> initialize({
    required String bookPath,
    required ColumnLayoutSpreadModeEnum spreadMode,
    required String formulaErrorText,
    required String openFormulaLabel,
    required String openTableLabel,
    String? pageIdentifier,
    EpubCfiEntity? cfi,
  });

  /// Re-attempt the current book's render in place after a render failure:
  /// re-arm the load-done signal and reload the WebView page on the existing
  /// controller + still-running server (a fresh renderer bootstrap). Throws
  /// [ReaderRenderFailedException] on the same terms as [initialize].
  Future<void> reload();

  Future<void> dispose();

  /// Emits why a chapter the reader navigated to could not be read, so it
  /// shows blank while the rest of the book reads on. Only the chapter
  /// document itself counts: an image or stylesheet that fails is left out
  /// of the page without a notice. Emitted only once the book has loaded.
  Stream<ReaderChapterLoadFailureCauseEnum> get onChapterLoadFailed;
}
