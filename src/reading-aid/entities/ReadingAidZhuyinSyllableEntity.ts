/** A zhuyin syllable split into its [base] symbols and its [tone] mark ('' for the first tone). */
export class ReadingAidZhuyinSyllableEntity {
    constructor(
        readonly base: string,
        readonly tone: string,
    ) {}
}
