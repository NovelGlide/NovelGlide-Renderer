/**
 * The variant characters (異體字) a Chinese reading table does not hold, for
 * `ReadingAidZhVariantMapper` to spell a word with: the standard characters
 * (正字) of each one, in the order they are listed. A variant can stand for
 * more than one (机: 几, 機).
 */
export class ReadingAidZhVariantTableEntity {
    constructor(readonly standardCharsByVariant: ReadonlyMap<string, readonly string[]>) {}
}
