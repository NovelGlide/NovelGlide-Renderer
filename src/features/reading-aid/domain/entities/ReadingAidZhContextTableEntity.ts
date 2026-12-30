import type { ReadingAidZhContextRuleEntity } from './ReadingAidZhContextRuleEntity';

/** The context rules of each word that has some, in the order they are tried. */
export class ReadingAidZhContextTableEntity {
    constructor(
        readonly rulesByWord: ReadonlyMap<string, readonly ReadingAidZhContextRuleEntity[]>,
    ) {}
}
