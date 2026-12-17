import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_rect_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_language.dart';

/// Data sent from the WebView when the user single-taps a CJK word.
///
/// [surface] is the resolved lookup head-word — for Japanese, kuromoji's
/// dictionary (基本) form so it matches JMdict's headword keying; for
/// Chinese (v1, char-by-char) the single tapped Han character. [cfi]
/// anchors the tapped token in the book; [rect] is the token's viewport
/// bounding box for popover anchoring; [lang] is the resolved book language
/// (`ja` / `zh`), which selects the dictionary partition.
///
/// [readingPerChar] / [reading] carry the renderer-resolved phonetic reading
/// (from the reading map / tokenizer, not the dictionary pack) so the popover's
/// download states can show the reading before any pack is downloaded:
/// [readingPerChar] is the per-character zh reading (注音 for 繁 / symbol-pinyin
/// for 簡), [reading] the whole-word ja katakana reading. Either is empty when
/// the reading can't be resolved.
class ReaderWordTappedEntity extends Equatable {
  const ReaderWordTappedEntity({
    required this.surface,
    required this.cfi,
    required this.lang,
    required this.rect,
    this.readingPerChar = const <String>[],
    this.reading = '',
    this.runs = const <ReaderRubyRunEntity>[],
  });

  /// The resolved lookup surface (ja: dictionary form; zh: tapped char).
  final String surface;

  /// The EPUB CFI of the tapped token's character span.
  final EpubCfi cfi;

  /// The resolved book language — selects the `ja` / `zh` dictionary.
  final ReaderWordLanguage lang;

  /// The tapped token's viewport bounding box (CSS px) for anchoring.
  final ReaderRectEntity rect;

  /// Per-character zh reading (注音 繁 / symbol-pinyin 簡); empty when unresolved.
  final List<String> readingPerChar;

  /// Whole-word ja katakana reading; empty when unresolved.
  final String reading;

  /// Renderer-computed ja display runs — the dictionary form aligned with
  /// its own reading (per-kanji ruby); empty for zh / when unresolvable.
  final List<ReaderRubyRunEntity> runs;

  @override
  List<Object?> get props => <Object?>[
    surface,
    cfi,
    lang,
    rect,
    readingPerChar,
    reading,
    runs,
  ];
}
