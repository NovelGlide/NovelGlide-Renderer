/// The Chinese reading-aid notation mode the user selects for the CJK
/// reading-aid overlay.
///
/// [auto] resolves the effective notation from the book's script (the
/// renderer-reported `setBookScript` signal) and the app's UI locale:
/// a Traditional-script book on a Traditional-Chinese UI resolves to
/// [taiwanZhuyin] (Taiwan Ministry-of-Education Bopomofo); everything
/// else resolves to [hanyuPinyin]. The two manual values force a
/// notation. Japanese always renders furigana — this choice only
/// affects Chinese text. The resolved value (never [auto]) is
/// wire-encoded to the renderer at the data layer.
enum ReadingAidZhReadingModeEnum { auto, taiwanZhuyin, hanyuPinyin }
