/**
 * One of the `innerWords` of `onWordTapped`, `{start, text, forms,
 * readingPerChar, interchangeForms}`: a shorter word that starts at [start]
 * (UTF-16 units) of the tapped Chinese one, with the fields a tapped word has:
 * [forms] are its `standardForms`.
 */
export class LookupInnerWordDto {
    constructor(
        readonly start: number,
        readonly text: string,
        readonly forms: readonly string[],
        readonly readingPerChar: readonly string[],
        readonly interchangeForms: readonly string[],
    ) {}
}
