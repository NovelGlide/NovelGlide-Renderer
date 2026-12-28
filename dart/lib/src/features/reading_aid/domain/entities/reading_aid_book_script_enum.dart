/// The Chinese script the renderer detected for the currently loaded
/// section, reported back to Dart over the `setBookScript` route.
///
/// [hant] = Traditional (繁體), [hans] = Simplified (簡體), [unknown] =
/// the renderer could not determine the script (e.g. a bare `zh`
/// `dc:language` with an inconclusive character sample). Dart owns the
/// gate decision: [hans] / [unknown] force Hanyu Pinyin (the Taiwan map
/// is Traditional-keyed and would render blank); [hant] unlocks the
/// Taiwan-Zhuyin path. The wire string is parsed only at the data layer.
enum ReadingAidBookScriptEnum { hant, hans, unknown }
