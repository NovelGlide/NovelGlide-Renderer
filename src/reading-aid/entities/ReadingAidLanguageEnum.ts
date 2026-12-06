/**
 * Per-book reading-aid language override. `'auto'` lets
 * the resolver read the book's `dc:language`; the explicit values force
 * the path.
 */
export enum ReadingAidLanguageEnum {
    Auto = 'auto',
    Japanese = 'japanese',
    Chinese = 'chinese',
}
