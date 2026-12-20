/**
 * The language a tapped word is looked up in, as `onWordTapped` sends it.
 * The codes are pinned in `test/fixtures/reader_bridge_codes/codes.json`
 * (`WordLanguage`), which the host's suite reads too.
 */
export enum LookupWordLanguageEnum {
    Ja = 'ja',
    Zh = 'zh',
    En = 'en',
}
