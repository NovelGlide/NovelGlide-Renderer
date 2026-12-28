/**
 * Unit tests for the zhuyin column `ReadingAidZhuyinDrawDataSource.drawReading` draws
 * beside a character and `findZhuyinColumnBox` gives the read-aloud mark. The split of a
 * reading into symbols and tone mark is tested with `ReadingAidZhuyinSyllableEntity`.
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
    it('three symbols stack without a gap, their middle on the middle of the box when none is given', () => {
        const stacked = readDrawnZhuyin(PLAIN_BOX, 'ㄓㄨㄛ', 20, 0);

        // 1.2 em right of the character's left; symbols 0.29 em, their middle
        // on the middle of the box, each baseline 0.88 of a symbol
        // below its top.
        expect(stacked.map((text) => [text.content, text.x, text.y, text.size])).toEqual([
            ['ㄓ', 124, expect.closeTo(6.404, 5), expect.closeTo(5.8, 5)],
            ['ㄨ', 124, expect.closeTo(12.204, 5), expect.closeTo(5.8, 5)],
            ['ㄛ', 124, expect.closeTo(18.004, 5), expect.closeTo(5.8, 5)],
        ]);
    });

    it('two symbols stand 0.3 of a symbol apart, around the same middle; one sits on it', () => {
        const pair = readDrawnZhuyin(PLAIN_BOX, 'ㄏㄨ', 20, 0);
        const single = readDrawnZhuyin(PLAIN_BOX, 'ㄕ', 20, 0);

        expect(pair.map((text) => text.y)).toEqual([expect.closeTo(8.434, 5), expect.closeTo(15.974, 5)]);
        expect(single.map((text) => text.y)).toEqual([expect.closeTo(12.204, 5)]);
    });

    it('a tone mark sits at the upper right of the last symbol, ˊ highest and ˋ lowest', () => {
        const readMark = (reading: string): DrawnZhuyinText => readDrawnZhuyin(PLAIN_BOX, reading, 20, 0).at(-1)!;

        expect(['ㄅㄨˊ', 'ㄅㄨˇ', 'ㄅㄨˋ'].map(readMark).map((mark) => [mark.content, mark.x, mark.y, mark.size])).toEqual([
            ['ˊ', expect.closeTo(128.64, 5), expect.closeTo(15.974 + 0.058, 5), expect.closeTo(10.44, 5)],
            ['ˇ', expect.closeTo(128.64, 5), expect.closeTo(15.974 + 0.696, 5), expect.closeTo(10.44, 5)],
            ['ˋ', expect.closeTo(128.64, 5), expect.closeTo(15.974 + 1.566, 5), expect.closeTo(10.44, 5)],
        ]);
        expect(readMark('ㄗㄨㄛˋ').y).toBeCloseTo(18.004 + 1.566);
    });

    it('after a Latin run the symbols sit at the inner edge of the spacing, the neutral dot above the top one', () => {
        const neutral = readDrawnZhuyin(AFTER_LATIN_BOX, '˙ㄌㄜ', 20, 13);

        expect(neutral.map((text) => [text.content, text.x, text.y])).toEqual([
            ['ㄌ', 127, expect.closeTo(8.434, 5)],
            ['ㄜ', 127, expect.closeTo(15.974, 5)],
            ['˙', 127, expect.closeTo(8.434 - 2.9, 5)],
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

        // Past the tone mark's strokes, 1.06 symbols right of the axis.
        expect(drawer.findZhuyinColumnBox(PLAIN_BOX, 20, 0).right).toBeCloseTo(124 + 5.8 * 1.06);
    });
});

describe('drawReading: the base font size the symbols scale from', () => {
    it('the captured base font size wins over the rect height', () => {
        const group = drawer.drawReading(buildRectList([PLAIN_BOX]), { reading: 'ㄚ', baseFontSize: 30 });

        expect(parseFloat(group.querySelector('text')!.getAttribute('font-size')!)).toBeCloseTo(8.7);
    });

    it('with no captured size, the rect height is the size', () => {
        const group = drawer.drawReading(buildRectList([PLAIN_BOX]), { reading: 'ㄚ' });

        expect(parseFloat(group.querySelector('text')!.getAttribute('font-size')!)).toBeCloseTo(5.8);
    });
});

describe('drawReading: the middle the symbols are centred on', () => {
    it('one, two or three symbols are all centred on the glyph middle given, counted from the top of the box', () => {
        const box = new DOMRect(100, 40, 20, 28);
        const readMiddle = (reading: string): number => {
            const texts = drawer.drawReading(buildRectList([box]), { reading, baseFontSize: 20, glyphMiddle: 13 })
                .querySelectorAll('text');
            const baselines = Array.from(texts, (text) => Number(text.getAttribute('y')));
            // A symbol is 5.8 px high, its baseline 0.88 of that below its top.
            return (baselines[0] + baselines[baselines.length - 1]) / 2 - 5.8 * 0.38;
        };

        expect(['ㄕ', 'ㄏㄨ', 'ㄓㄨㄛ'].map(readMiddle)).toEqual(Array(3).fill(expect.closeTo(53, 5)));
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

    it('the marks beside the symbols are lighter, as they are drawn larger; the neutral dot is not', () => {
        const readWeights = (reading: string): string[][] => drawZhuyinTexts({ reading, baseFontSize: 20 })
            .map((text) => [text.textContent ?? '', text.getAttribute('font-family') ?? '', text.getAttribute('font-weight') ?? '']);

        expect(readWeights('ㄨˇ')).toEqual([
            ['ㄨ', 'NovelGlide Zhuyin', '700'],
            ['ˇ', 'NovelGlide Zhuyin', '400'],
        ]);
        expect(readWeights('˙ㄌ')).toEqual([
            ['ㄌ', 'NovelGlide Zhuyin', '700'],
            ['˙', 'NovelGlide Zhuyin', '700'],
        ]);
    });

    it('a first-tone reading draws its symbols only, no tone mark', () => {
        expect(drawZhuyinTexts({ reading: 'ㄧㄣ', baseFontSize: 20 }).map((text) => text.textContent)).toEqual(['ㄧ', 'ㄣ']);
    });
});
