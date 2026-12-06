/**
 * A maximal stretch of a surface that is all kana or all not: its [text], and
 * whether it [isKana].
 */
export class ReadingAidFuriganaSegmentEntity {
    constructor(
        readonly text: string,
        readonly isKana: boolean,
    ) {}
}
