import { ReadingAidReadingEntity } from '../../entities/ReadingAidReadingEntity';
import type { ReadingAidNumberedPinyinSpeller } from './ReadingAidNumberedPinyinSpeller';
import type { ReadingAidZhReadingFinder } from './ReadingAidZhReadingFinder';

/**
 * What a voice must be told of a 繁體 sentence: its characters read otherwise
 * than they are by themselves, each as numbered pinyin. The book's own ruby
 * comes first; the rest is the page's 注音 judgement, from the same table. A
 * neutral tone is left to the voice, which tells it from the sentence.
 */
export class ReadingAidZhSpokenReadingFinder {
    constructor(
        private readonly _readingAidZhuyinReadingFinder: ReadingAidZhReadingFinder,
        private readonly _readingAidNumberedPinyinSpeller: ReadingAidNumberedPinyinSpeller,
    ) {}

    /**
     * The unusual readings of [text], one per character, in order; [rubies]
     * are the book's own, in any notation. None before the table was loaded:
     * nothing then tells an unusual reading from the usual one.
     */
    findSpokenReadings(
        text: string,
        rubies: readonly ReadingAidReadingEntity[],
    ): ReadingAidReadingEntity[] {
        if (!this._readingAidZhuyinReadingFinder.hasTable) {
            return [];
        }
        const readingByStart = new Map<number, ReadingAidReadingEntity>();
        for (const reading of [
            ...this._findTableReadings(text),
            ...rubies.flatMap((ruby) => this._splitRuby(text, ruby)),
        ]) {
            readingByStart.set(reading.start, reading);
        }
        return [...readingByStart.values()]
            .filter((reading) => this._isUnusual(text, reading))
            .sort((a, b) => a.start - b.start);
    }

    /** The readings the page would draw over [text] with the tone sandhi off. */
    private _findTableReadings(text: string): ReadingAidReadingEntity[] {
        return this._readingAidZhuyinReadingFinder.findReadingGroups(text, false)
            .flatMap((group) => group.readings)
            .flatMap(({ start, length, reading }) => {
                const spelled = this._readingAidNumberedPinyinSpeller.spell(reading);
                return spelled === null
                    ? []
                    : [new ReadingAidReadingEntity(start, length, spelled)];
            });
    }

    /**
     * [ruby] as one reading per character it stands over. None when it isn't
     * one syllable for each, such as a translation or emphasis dots: the
     * table reads those characters then.
     */
    private _splitRuby(text: string, ruby: ReadingAidReadingEntity): ReadingAidReadingEntity[] {
        const chars = Array.from(text.slice(ruby.start, ruby.start + ruby.length));
        const syllables = ruby.reading.trim().split(/\s+/)
            .map((syllable) => this._readingAidNumberedPinyinSpeller.spell(syllable));
        if (syllables.length !== chars.length) {
            return [];
        }
        const readings: ReadingAidReadingEntity[] = [];
        let { start } = ruby;
        for (const [index, syllable] of syllables.entries()) {
            if (syllable === null) {
                return [];
            }
            const { length } = chars[index];
            readings.push(new ReadingAidReadingEntity(start, length, syllable));
            start += length;
        }
        return readings;
    }

    /**
     * Whether a voice must be told [reading]. It changes the tone of 一 and 不
     * by the text around them itself, so a book that prints that tells it
     * nothing new.
     */
    private _isUnusual(text: string, { start, length, reading }: ReadingAidReadingEntity): boolean {
        const char = text.slice(start, start + length);
        return !reading.endsWith('5')
            && !['一yi2', '一yi4', '不bu2'].includes(`${char}${reading}`)
            && !this._findTableReadings(char).some((own) => own.reading === reading);
    }
}
