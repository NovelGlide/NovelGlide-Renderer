/** One part of a `ruby`: the nodes of its [base] text, and the [reading] over them. */
export class BookTextRubyPairEntity {
    constructor(
        readonly base: readonly Node[],
        readonly reading: string,
    ) {}
}
