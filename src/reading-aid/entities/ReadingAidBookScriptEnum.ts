/**
 * The book's detected Han SCRIPT, reported to Dart via `setBookScript` so the
 * Dart side can resolve the 'auto' mode. `'hant'` = traditional, `'hans'` =
 * simplified, `'unknown'` = no Han text to judge.
 */
export enum ReadingAidBookScriptEnum {
    Hant = 'hant',
    Hans = 'hans',
    Unknown = 'unknown',
}
