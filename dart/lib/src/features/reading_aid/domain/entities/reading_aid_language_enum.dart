/// Per-book override for which language the CJK reading-aid overlay
/// annotates (the furigana / pinyin escape hatch — design delta DD8).
///
/// [auto] resolves the language from the book's declared `dc:language`
/// in the renderer; the manual values force the path when auto-detect
/// is wrong (missing / wrong `dc:language`, a mixed-language book, or a
/// pure-kanji Japanese passage that otherwise reads as Chinese pinyin).
/// The wire conversion to the renderer string happens only at the data
/// layer.
enum ReadingAidLanguageEnum { auto, japanese, chinese }
