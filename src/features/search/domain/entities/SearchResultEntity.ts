/** One match of a whole-book search: where it is, and the text around it. */
export class SearchResultEntity {
    constructor(
        readonly cfi: string,
        readonly excerpt: string,
    ) {}
}
