/**
 * One line of the context rule file: the last characters of a word
 * take [readings], one each, when the text before the word matches [before] and
 * the text after it matches [after]; with none, the word keeps the reading it has.
 */
export class ReadingAidZhContextRuleEntity {
    constructor(
        readonly before: RegExp,
        readonly after: RegExp,
        readonly readings: readonly string[],
    ) {}
}
