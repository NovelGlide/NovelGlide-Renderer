import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi.dart';

/// Parses and constructs EPUB Canonical Fragment Identifiers (CFIs).
///
/// CFI format: `epubcfi(/6/{step}[chapterId]!/path/...)` where `{step}` is
/// derived from the zero-based spine index as `(spineIndex + 1) * 2`,
/// matching the convention used by epubjs on the WebView side. Diverging
/// from `renderer/`'s computation silently breaks chapter navigation.
abstract final class EpubCfiParser {
  static final RegExp _chapterIdPattern = RegExp(r'\[([^\]]+)\]');
  static final RegExp _spineStepPattern = RegExp(r'/6/(\d+)');
  static const String _cfiPrefix = 'epubcfi(';

  /// Returns `true` if [cfiString] is a recognisable EPUB CFI.
  static bool isValid(String cfiString) =>
      cfiString.startsWith(_cfiPrefix) && cfiString.endsWith(')');

  /// Parses [cfiString] into an [EpubCfi].
  ///
  /// Returns `null` when [cfiString] is not a valid CFI (i.e. does not match
  /// `epubcfi(...)`). When the CFI contains no bracketed chapter identifier,
  /// [EpubCfi.chapterIdRef] will be an empty string.
  ///
  /// Example:
  /// ```dart
  /// final EpubCfi? cfi =
  ///     EpubCfiParser.parse('epubcfi(/6/4[chapter_03.xhtml]!/4/2/1:0)');
  /// // cfi?.chapterIdRef == 'chapter_03.xhtml'
  /// ```
  static EpubCfi? parse(String cfiString) {
    if (!isValid(cfiString)) {
      return null;
    }

    final RegExpMatch? match = _chapterIdPattern.firstMatch(cfiString);

    return EpubCfi(cfiString: cfiString, chapterIdRef: match?.group(1) ?? '');
  }

  /// Builds a chapter-level [EpubCfi] for [chapterIdentifier].
  ///
  /// [spineIndex] is the zero-based position of the chapter in the epub spine.
  /// The resulting CFI takes the form `epubcfi(/6/{step}[id]!/4)`.
  ///
  /// Example:
  /// ```dart
  /// final EpubCfi cfi = EpubCfiParser.fromChapterIdentifier(
  ///   chapterIdentifier: 'chapter_03.xhtml',
  ///   spineIndex: 1,
  /// );
  /// // cfi.cfiString == 'epubcfi(/6/4[chapter_03.xhtml]!/4)'
  /// ```
  static EpubCfi fromChapterIdentifier({
    required String chapterIdentifier,
    required int spineIndex,
  }) {
    final int cfiStep = (spineIndex + 1) * 2;
    final String cfiString = 'epubcfi(/6/$cfiStep[$chapterIdentifier]!/4)';

    return EpubCfi(cfiString: cfiString, chapterIdRef: chapterIdentifier);
  }

  /// Extracts the zero-based spine index from [cfiString].
  ///
  /// Parses the `/6/{step}` spine step and returns `step / 2 - 1`.
  /// Returns `null` when no spine step is found.
  ///
  /// Example:
  /// ```dart
  /// EpubCfiParser.parseSpineIndex('epubcfi(/6/20!/4/4[foo]/2:0)'); // 9
  /// ```
  static int? parseSpineIndex(String cfiString) {
    final RegExpMatch? match = _spineStepPattern.firstMatch(cfiString);
    if (match == null) {
      return null;
    }
    final int step = int.parse(match.group(1)!);
    return step ~/ 2 - 1;
  }
}
