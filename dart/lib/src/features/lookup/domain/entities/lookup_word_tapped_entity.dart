import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/core/ruby/domain/entities/ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_book_word_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_inner_word_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_rect_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_language_enum.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_sentence_entity.dart';

/// Data sent from the WebView when the user single-taps a CJK or English word.
///
/// [surface] is the resolved lookup head-word — for Japanese, kuromoji's
/// dictionary (基本) form so it matches JMdict's headword keying; for
/// Chinese the whole word, or the tapped character when no word covers it. [cfi]
/// anchors the tapped token in the book; [rect] is the token's viewport
/// bounding box for popover anchoring; [lang] is the language of the word
/// (`ja` / `zh` / `en`), which selects the dictionary partition.
///
/// [readingPerChar] / [reading] carry the renderer-resolved phonetic reading
/// (from the reading map / tokenizer, not the dictionary pack) so the popover's
/// download states can show the reading before any pack is downloaded:
/// [readingPerChar] is the per-character zh reading (注音 for 繁 / symbol-pinyin
/// for 簡), [reading] the whole-word ja katakana reading. Either is empty when
/// the reading can't be resolved.
///
/// For English ([lang] [LookupWordLanguageEnum.english]), [surface] is the
/// tapped word with plain apostrophes, no punctuation and no possessive `'s`,
/// case kept; [compound] is the hyphenated word it is part of (`well-known`),
/// empty when none.
///
/// [words] are the tapped word, at [tappedIndex], among those beside it in the
/// book, in every language, for finding a phrase or a longer word.
class LookupWordTappedEntity extends Equatable {
  const LookupWordTappedEntity({
    required this.surface,
    required this.cfi,
    required this.lang,
    required this.rect,
    this.readingPerChar = const <String>[],
    this.reading = '',
    this.runs = const <RubyRunEntity>[],
    this.compound = '',
    this.words = const <LookupBookWordEntity>[],
    this.tappedIndex = 0,
    this.sentence,
    this.standardForms = const <String>[],
    this.interchangeForms = const <String>[],
    this.innerWords = const <LookupInnerWordEntity>[],
  });

  /// The resolved lookup surface (ja: dictionary form; zh: the word).
  final String surface;

  /// The EPUB CFI of the tapped token's character span.
  final EpubCfiEntity cfi;

  /// The resolved language — selects the `ja` / `zh` / `en` dictionary.
  final LookupWordLanguageEnum lang;

  /// The tapped token's viewport bounding box (CSS px) for anchoring.
  final LookupRectEntity rect;

  /// Per-character zh reading (注音 繁 / symbol-pinyin 簡); empty when unresolved.
  final List<String> readingPerChar;

  /// Whole-word ja katakana reading; empty when unresolved.
  final String reading;

  /// Renderer-computed ja display runs — the dictionary form aligned with
  /// its own reading (per-kanji ruby); empty for zh / when unresolvable.
  final List<RubyRunEntity> runs;

  /// The whole hyphenated English word the tapped part belongs to; empty when
  /// none, and for Chinese and Japanese.
  final String compound;

  /// The tapped word and those beside it, in the order of the book. English has
  /// up to four on each side, from the same sentence, normalized as [surface]
  /// is; Chinese and Japanese up to seven, none past punctuation, as the book
  /// writes them: joined, they are the text there.
  final List<LookupBookWordEntity> words;

  /// Where the tapped word is in [words].
  final int tappedIndex;

  /// The sentence the word is in, without the readings beside its characters;
  /// null when it can't be told.
  final LookupWordSentenceEntity? sentence;

  /// The spellings in standard characters (正字) to look a Chinese [surface]
  /// up by when the book prints it with variant ones (什麽: 什麼; 机: 几, 機),
  /// each as long as [surface]; empty when [surface] is looked up as it is.
  final List<String> standardForms;

  /// The characters a Chinese [surface] also stands for besides its own
  /// meanings (鈔: 抄); empty when none.
  final List<String> interchangeForms;

  /// The shorter words inside a Chinese [surface] that cover the tapped
  /// character, longest first, for when the dictionary lacks [surface]; empty
  /// when there are none.
  final List<LookupInnerWordEntity> innerWords;

  @override
  List<Object?> get props => <Object?>[
    surface,
    cfi,
    lang,
    rect,
    readingPerChar,
    reading,
    runs,
    compound,
    words,
    tappedIndex,
    sentence,
    standardForms,
    interchangeForms,
    innerWords,
  ];
}
