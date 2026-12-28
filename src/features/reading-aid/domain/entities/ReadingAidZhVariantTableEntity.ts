/**
 * The variant characters (異體字) of Chinese and the standard characters (正字)
 * each one stands for, in the order they are listed, for
 * `ReadingAidZhVariantMapper` to spell a word with. A variant can stand for
 * more than one (机: 几, 機).
 */
export class ReadingAidZhVariantTableEntity {
    constructor(readonly standardCharsByVariant: ReadonlyMap<string, readonly string[]>) {}
}
