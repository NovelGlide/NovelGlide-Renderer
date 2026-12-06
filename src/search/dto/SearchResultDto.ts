/** One match of a whole-book search: the [cfi] of its position and its [excerpt]. */
export class SearchResultDto {
    constructor(
        readonly cfi: string,
        readonly excerpt: string,
    ) {}
}
