/**
 * Unit tests for the zhuyin column `ReadingAidZhuyinDrawDataSource.drawReading` draws
 * beside a character and `findZhuyinColumnBox` gives the read-aloud mark
 * (`src/features/reading-aid/domain/services/ReadingAidZhuyinDrawDataSource.ts`). The split of
 * a reading into symbols and tone mark is `ReadingAidZhuyinSyllableEntity.fromReading`'s now,
 * tested in its own file.
 *
 * `drawReading` is the old `drawReading` under the name every
 * `ReadingAidReadingDrawer` shares (assumed); the symbols and
 * tone marks sit where they sat.
 */

import { ReadingAidZhuyinDrawDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidZhuyinDrawDataSource';
import { buildRectList } from '../../../../support/FakeLayout';

const drawer = new ReadingAidZhuyinDrawDataSource();

/** One symbol or tone mark `drawReading` drew: where its anchor sits, and its size. */
class DrawnZhuyinText {
    constructor(readonly content: string, readonly x: number, readonly y: number, readonly size: number) {}
}

/** The texts `drawReading` draws for [reading] beside [box], in a font of [baseFontSize]. */
function readDrawnZhuyin(box: DOMRect, reading: string, baseFontSize: number, letterSpacing: number): DrawnZhuyinText[] {
    const group = drawer.drawReading(buildRectList([box]), { reading, baseFontSize, letterSpacing });
    return Array.from(group.querySelectorAll('text'), (text) => new DrawnZhuyinText(
        text.textContent ?? '',
        Number(text.getAttribute('x')),
        Number(text.getAttribute('y')),
        parseFloat(text.getAttribute('font-size') ?? ''),
    ));
}

/** A character after a Latin run: autospace widens its box past one em, and its letter spacing follows. */
const AFTER_LATIN_BOX = new DOMRect(100, 0, 40, 20);
/** A full-width character 20 px high, its box one em wide. */
const PLAIN_BOX = new DOMRect(100, 0, 20, 20);

describe('the zhuyin column (the read-aloud mark reaches over the zhuyin the reader draws)', () => {
    it('drawReading draws each symbol and tone mark where it did before the column was shared', () => {
        const stacked = readDrawnZhuyin(PLAIN_BOX, 'ㄓㄨㄛˊ', 20, 0);
        const neutral = readDrawnZhuyin(AFTER_LATIN_BOX, '˙ㄌㄜ', 20, 13);

        // 1.25 em right of the character's left, or the inner edge of its
        // spacing where that is further right; symbols 0.4 em, stacked and
        // centred on the line, the tone mark beside the bottom one and the
        // neutral dot above the top one.
        expect(stacked.map((text) => [text.content, text.x, text.y, text.size])).toEqual([
            ['ㄓ', 125, expect.closeTo(6.4, 5), 8],
            ['ㄨ', 125, expect.closeTo(14.4, 5), 8],
            ['ㄛ', 125, expect.closeTo(22.4, 5), 8],
            ['ˊ', expect.closeTo(129.4, 5), expect.closeTo(20, 5), 8],
        ]);
        expect(neutral.map((text) => [text.content, text.x, text.y, text.size])).toEqual([
            ['ㄌ', 127, expect.closeTo(10.4, 5), 8],
            ['ㄜ', 127, expect.closeTo(18.4, 5), 8],
            ['˙', 127, expect.closeTo(6.4, 5), 8],
        ]);
    });

    it('findZhuyinColumnBox gives the column beside a character: right of the character, '
        + 'over every symbol and tone mark drawReading draws there', () => {
        const cases: Array<[DOMRect, string, number]> = [
            [PLAIN_BOX, 'ㄓㄨㄛˊ', 0],
            [PLAIN_BOX, '˙ㄌㄜ', 0],
            [PLAIN_BOX, 'ㄚ', 0],
            [AFTER_LATIN_BOX, 'ㄕˋ', 13],
        ];

        for (const [box, reading, letterSpacing] of cases) {
            const column = drawer.findZhuyinColumnBox(box, 20, letterSpacing);
            const anchors = readDrawnZhuyin(box, reading, 20, letterSpacing).map((text) => text.x);

            // The column starts past the character's own glyph, one em from its left.
            expect(column.left).toBeGreaterThanOrEqual(box.left + 20);
            expect(column.left).toBeLessThan(Math.min(...anchors));
            // Its outer edge is past every anchor, the tone mark's included.
            expect(column.right).toBeGreaterThan(Math.max(...anchors));
        }
    });
});

describe('drawReading: the base font size the symbols scale from', () => {
    it('the captured base font size wins over the rect height', () => {
        const group = drawer.drawReading(buildRectList([PLAIN_BOX]), { reading: 'ㄚ', baseFontSize: 30 });

        expect(parseFloat(group.querySelector('text')!.getAttribute('font-size')!)).toBeCloseTo(12);
    });

    it('with no captured size, the rect height is the size', () => {
        const group = drawer.drawReading(buildRectList([PLAIN_BOX]), { reading: 'ㄚ' });

        expect(parseFloat(group.querySelector('text')!.getAttribute('font-size')!)).toBeCloseTo(8);
    });
});

describe('drawReading: what the reader sees on edge cases', () => {
    function drawZhuyinTexts(options: Record<string, unknown>): SVGTextElement[] {
        return Array.from(drawer.drawReading(buildRectList([PLAIN_BOX]), options).querySelectorAll('text'));
    }

    it('no reading given: nothing is drawn', () => {
        expect(drawZhuyinTexts({ baseFontSize: 20 })).toEqual([]);
    });

    it('no box for the run: an empty group, no error', () => {
        const none = buildRectList([]);

        const group = drawer.drawReading(none, { reading: 'ㄚ', baseFontSize: 20 });

        expect(group.childElementCount).toBe(0);
    });

    it('the colour given is the fill of every symbol and tone mark; none given is currentColor', () => {
        const given = drawZhuyinTexts({ reading: 'ㄓㄨㄛˊ', baseFontSize: 20, color: '#336699' });
        const none = drawZhuyinTexts({ reading: 'ㄓㄨㄛˊ', baseFontSize: 20 });

        expect(given.map((text) => text.getAttribute('fill'))).toEqual(Array(4).fill('#336699'));
        expect(none.map((text) => text.getAttribute('fill'))).toEqual(Array(4).fill('currentColor'));
    });

    it('every symbol and tone mark is centred on its anchor', () => {
        const texts = drawZhuyinTexts({ reading: '˙ㄌㄜ', baseFontSize: 20 });

        expect(texts.map((text) => text.getAttribute('text-anchor'))).toEqual(Array(3).fill('middle'));
    });

    it('a first-tone reading draws its symbols only, no tone mark', () => {
        expect(drawZhuyinTexts({ reading: 'ㄧㄣ', baseFontSize: 20 }).map((text) => text.textContent)).toEqual(['ㄧ', 'ㄣ']);
    });
});
