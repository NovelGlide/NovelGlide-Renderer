import { ReadingAidZhVariantTableEntity } from '../../entities/ReadingAidZhVariantTableEntity';

/**
 * Pairs no table file holds, because each of these is a character of its own
 * too. They follow what the definitions of 《重編國語辭典修訂本》 say:
 * 于 同「於」, 「抄掠」也作「鈔掠」.
 */
const EXTRA_STANDARD_CHARS: ReadonlyArray<readonly [string, string]> = [
    ['于', '於'], ['鈔', '抄'],
];

/**
 * Variants with a rare reading of their own (台 ㄧˊ, 万 ㄇㄛˋ) that a book
 * nearly always means as the standard character, also when they stand alone.
 */
const VARIANTS_READ_AS_STANDARD: ReadonlySet<string> = new Set(['台', '万', '洒', '坏', '据']);

/**
 * Standard characters that also stand for another one, which the dictionary
 * does not say in an entry of theirs: the host adds that to what it shows.
 */
const INTERCHANGE_CHARS: ReadonlyMap<string, string> = new Map([['鈔', '抄']]);

/**
 * Spells Chinese words in standard characters (正字), so that a word a book
 * prints with variant ones (什麽, 儍) is found in the reading table. A
 * standard form is always one character, so a spelling is as long as the word
 * and its syllables stay aligned with the book's text. It keeps no table: the zhuyin
 * Finder keeps the one parsed for it and hands it to each call.
 */
export class ReadingAidZhVariantMapper {
    /**
     * Parses the table text (`variant\tstandard[\tstandard…]`, `#` lines
     * skipped) and adds the pairs the file does not hold. A malformed line is
     * skipped with a `console.warn`.
     */
    parseVariants(text: string): ReadingAidZhVariantTableEntity {
        const standardCharsByVariant = new Map<string, readonly string[]>();
        for (const line of text.split('\n')) {
            if (line !== '' && !line.startsWith('#')) {
                this._parseLine(line, standardCharsByVariant);
            }
        }
        for (const [variant, standard] of EXTRA_STANDARD_CHARS) {
            standardCharsByVariant.set(variant, [standard]);
        }
        return new ReadingAidZhVariantTableEntity(standardCharsByVariant);
    }

    private _parseLine(line: string, standardCharsByVariant: Map<string, readonly string[]>): void {
        const [variant, ...standards] = line.split('\t');
        if (standards.length === 0 || [variant, ...standards].some((char) => char.length !== 1)) {
            // Committed-map data, never book text; the slice bounds the log.
            console.warn(`[ReadingAidZhVariantMapper] malformed variant-map line skipped: ${line.slice(0, 20)}`);
            return;
        }
        standardCharsByVariant.set(variant, standards);
    }

    /**
     * What [char] can be spelled as: itself first, then the standard characters
     * it stands for.
     */
    listCharSpellings(variants: ReadingAidZhVariantTableEntity, char: string): string[] {
        return [char, ...variants.standardCharsByVariant.get(char) ?? []];
    }

    /**
     * Whether [char], standing alone, is read as its standard character though
     * it has a reading of its own.
     */
    isReadAsStandard(char: string): boolean {
        return VARIANTS_READ_AS_STANDARD.has(char);
    }

    /** The characters [word] also stands for besides its own meanings (鈔: 抄). */
    listInterchangeForms(word: string): string[] {
        const char = INTERCHANGE_CHARS.get(word);
        return char === undefined ? [] : [char];
    }
}
