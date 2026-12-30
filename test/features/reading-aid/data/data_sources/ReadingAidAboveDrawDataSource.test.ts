import { SHARED_SVG_NAMESPACE } from '@src/core/shared/domain/entities/SharedSvgNamespace';
import { ReadingAidAboveDrawDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidAboveDrawDataSource';
import { FakeTextMetrics } from '../../../../support/FakeTextMetrics';
import { buildRectList } from '../../../../support/FakeLayout';

/**
 * `src/features/reading-aid/domain/services/ReadingAidAboveDrawDataSource.ts`: `drawReading`, the
 * foliate draw function that puts a pinyin or furigana reading above its
 * characters (right of them in vertical text), and `findAboveReadingBox`,
 * the box on the page of a reading it drew, which the read-aloud mark cuts
 * out of the text it inverts (the mark is on the text only).
 *
 * The box is the drawn `text`'s `getBBox()`, reached along the reading's own
 * direction by the ink its glyphs put past their advance (canvas
 * `measureText`, scaled by `textLength ÷ width` when the reading is squeezed);
 * a reading standing upright in vertical text spans half its font size either
 * side of the box's centre across; every edge is then pushed out to the
 * device pixel grid (`1 / devicePixelRatio`).
 *
 * jsdom lays nothing out and has no canvas, so three things are faked: the
 * `getBBox` of the drawn `text` (assigned on that element), the 2D context a
 * canvas gives (`measureText` answers fixed ink metrics and records the font
 * it measured with), and `devicePixelRatio`. The reading's font size,
 * direction and squeeze are the attributes `drawReading` writes, which
 * jsdom keeps as written. Each case builds a drawer of its own: its canvas
 * context is made once and kept, and `measureReadingWidth` measures in it too.
 */

/** The base characters' font size every case draws with: its readings are 11 px. */
const BASE_FONT_SIZE = 20;

/** The font family a case hands over, as a computed `font-family` reads. */
const READING_FONT_FAMILY = '"Hiragino Mincho ProN", serif';

/** A 2D context holding only what measuring a reading's ink reads: a font, and `measureText`. */
class FakeInkMeasureContext {
    font = '';

    /** The font of each `measureText` call, in order. */
    readonly measuredFonts: string[] = [];

    constructor(private readonly _ink: FakeTextMetrics) {}

    measureText(): TextMetrics {
        this.measuredFonts.push(this.font);
        return this._ink;
    }
}

/** A box as [x, y, width, height], as a `DOMRect` gives it. */
type RectValues = [number, number, number, number];

function readRectValues(rect: DOMRect): RectValues {
    return [rect.x, rect.y, rect.width, rect.height];
}


/** Makes every canvas give [context] for `getContext('2d')`; null stands for no 2D context. */
function installCanvasContext(context: FakeInkMeasureContext | null): void {
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
        ((contextId: string) => (contextId === '2d' ? context : null)) as typeof HTMLCanvasElement.prototype.getContext,
    );
}
/** Sets the device pixel ratio the page reports. */
function setDevicePixelRatio(ratio: number): void {
    Object.defineProperty(window, 'devicePixelRatio', { value: ratio, configurable: true });
}

/** What `drawReading` draws for [reading] beside [rect], across or in [writingMode]. */
function drawReading(
    drawer: ReadingAidAboveDrawDataSource,
    reading: string,
    rect: DOMRect,
    writingMode: string = 'horizontal-tb',
    overhang?: number,
): SVGElement {
    return drawer.drawReading(buildRectList([rect]), {
        reading,
        writingMode,
        baseFontSize: BASE_FONT_SIZE,
        overhang,
    });
}

/** Puts [group] on the page, inside the svg foliate draws in. */
function showOnPage(group: SVGElement): SVGElement {
    const svg = document.createElementNS(SHARED_SVG_NAMESPACE, 'svg');
    svg.append(group);
    document.body.append(svg);
    return group;
}

/** Gives the `text` [group] holds [box] as its `getBBox()`, and returns the fake to count its calls. */
function stubBoundingBox(group: SVGElement, box: DOMRect): jest.Mock<DOMRect, []> {
    const text = group.querySelector('text') as SVGTextElement;
    const getBBox = jest.fn((): DOMRect => box);
    text.getBBox = getBBox;
    return getBBox;
}

/** The base run across: 40 wide, 20 high, at (100, 50); its reading is squeezed past 34 px. */
const ACROSS_RUN = new DOMRect(100, 50, 40, 20);

/** The base run of a vertical column: 20 wide, 40 high, at (100, 50). */
const UPRIGHT_RUN = new DOMRect(100, 50, 20, 40);

let originalDevicePixelRatio: PropertyDescriptor | null = null;

beforeEach(() => {
    originalDevicePixelRatio = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio') ?? null;
});

afterEach(() => {
    jest.restoreAllMocks();
    if (originalDevicePixelRatio === null) {
        Reflect.deleteProperty(window, 'devicePixelRatio');
    } else {
        Object.defineProperty(window, 'devicePixelRatio', originalDevicePixelRatio);
    }
    document.body.innerHTML = '';
});

describe('drawReading: where it draws a reading', () => {
    it('across: centred over the run, its baseline 0.15 em above the glyph\'s top, 11 px for a 20 px run',
        () => {
            installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
            const drawer = new ReadingAidAboveDrawDataSource();

            const text = drawReading(drawer, 'jiǎ', ACROSS_RUN).querySelector('text')!;

            expect(text.getAttribute('x')).toBe('120');
            expect(text.getAttribute('y')).toBe('47');
            expect(text.getAttribute('font-size')).toBe('11px');
            expect(text.hasAttribute('writing-mode')).toBe(false);
            expect(text.hasAttribute('textLength')).toBe(false);
        });

    it('kana across: 0.55 of the characters, as pinyin is', () => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
        const drawer = new ReadingAidAboveDrawDataSource();

        const text = drawReading(drawer, 'かん', ACROSS_RUN).querySelector('text')!;

        expect(text.getAttribute('font-size')).toBe('11px');
    });

    it.each([
        ['kana, past the 5 px kept for a highlight\'s line, half the size of the characters as the '
            + 'book\'s own readings are', 'かん', '130', '10px'],
        ['pinyin, next to the characters, as a line in Chinese runs left of them', 'jiǎ', '125.5', '11px'],
    ])('vertical %s: right of the column, at the column\'s middle', (_, reading, x, fontSize) => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
        const drawer = new ReadingAidAboveDrawDataSource();

        const text = drawReading(drawer, reading, UPRIGHT_RUN, 'vertical-rl').querySelector('text')!;

        expect(text.getAttribute('x')).toBe(x);
        expect(text.getAttribute('y')).toBe('70');
        expect(text.getAttribute('font-size')).toBe(fontSize);
        expect(text.getAttribute('writing-mode')).toBe('vertical-rl');
    });

    it('vertical, in a font whose box is thicker than its characters: in the same place', () => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
        const drawer = new ReadingAidAboveDrawDataSource();
        // The 20 px characters stay at 100 to 120, in the middle of a box of 28.
        const thickRun = new DOMRect(96, 50, 28, 40);

        const text = drawReading(drawer, 'かん', thickRun, 'vertical-rl').querySelector('text')!;

        expect(text.getAttribute('x')).toBe('130');
    });

    it('a reading wider than 85% of its run: squeezed to that length', () => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(40, 0, 40)));
        const drawer = new ReadingAidAboveDrawDataSource();

        const text = drawReading(drawer, 'zhōngguó', ACROSS_RUN).querySelector('text')!;

        expect(text.getAttribute('textLength')).toBe('34');
        expect(text.getAttribute('lengthAdjust')).toBe('spacingAndGlyphs');
    });

    // The run is 40 px long and its characters 20 px, so half an em past each end makes room for 60.
    it.each([
        ['as long as its characters: its own size', 40, undefined, null],
        ['longer than its characters, with no room past them: squeezed onto them', 50, undefined, '40'],
        ['that just fits the room past its characters: its own size', 60, 0.5, null],
        ['longer than the room past its characters: squeezed into it', 61, 0.5, '60'],
    ])('kana %s, across and in a column', (_, width, overhang, textLength) => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(width, 0, width)));
        const drawer = new ReadingAidAboveDrawDataSource();

        const across = drawReading(drawer, 'かん', ACROSS_RUN, 'horizontal-tb', overhang).querySelector('text')!;
        const upright = drawReading(drawer, 'かん', UPRIGHT_RUN, 'vertical-rl', overhang).querySelector('text')!;

        expect(across.getAttribute('textLength')).toBe(textLength);
        // Two kana of 10 px, held to that in a column, where iOS gives each a little more.
        expect(upright.getAttribute('textLength')).toBe(textLength ?? '20');
        expect(upright.getAttribute('lengthAdjust')).toBe(textLength === null ? 'spacing' : 'spacingAndGlyphs');
    });
});

describe('drawReading: the base font size the reading scales from', () => {
    it('the captured base font size wins over the rect height', () => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
        const drawer = new ReadingAidAboveDrawDataSource();

        const group = drawer.drawReading(buildRectList([ACROSS_RUN]), { reading: 'jiǎ', baseFontSize: 24 });

        expect(parseFloat(group.querySelector('text')!.getAttribute('font-size')!)).toBeCloseTo(13.2);
    });

    it('with no captured size, the rect height is the size', () => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
        const drawer = new ReadingAidAboveDrawDataSource();

        const group = drawer.drawReading(buildRectList([UPRIGHT_RUN]), { reading: 'jiǎ' });

        expect(parseFloat(group.querySelector('text')!.getAttribute('font-size')!)).toBeCloseTo(22);
    });
});

describe('findAboveReadingBox: the box of a reading on the page', () => {
    it('across: the bounding box, reached left and right by the ink past the advance, '
        + 'each edge pushed out to the half pixel; a DOMRect', () => {
        setDevicePixelRatio(2);
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 1.5, 22)));
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = showOnPage(drawReading(drawer, 'jiǎ', ACROSS_RUN));
        stubBoundingBox(group, new DOMRect(110.2, 36.3, 19.6, 12.4));

        const box = drawer.findAboveReadingBox(group, READING_FONT_FAMILY);

        expect(box).toBeInstanceOf(DOMRect);
        // 110.2 − 1.5 down to 108.5; 129.8 + 2 up to 132; 36.3 down to 36; 48.7 up to 49.
        expect(readRectValues(box!)).toEqual([108.5, 36, 23.5, 13]);
    });

    it('the ink is measured in the reading\'s own font: its font-size attribute and the '
        + 'family handed over', () => {
        setDevicePixelRatio(2);
        const context = new FakeInkMeasureContext(new FakeTextMetrics(20, 1.5, 22));
        installCanvasContext(context);
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = showOnPage(drawReading(drawer, 'jiǎ', ACROSS_RUN));
        stubBoundingBox(group, new DOMRect(110.2, 36.3, 19.6, 12.4));
        const fontsMeasuredDrawing = context.measuredFonts.length;

        drawer.findAboveReadingBox(group, READING_FONT_FAMILY);

        const fontsMeasuredFinding = context.measuredFonts.slice(fontsMeasuredDrawing);
        expect(fontsMeasuredFinding).not.toEqual([]);
        expect(new Set(fontsMeasuredFinding)).toEqual(new Set([`11px ${READING_FONT_FAMILY}`]));
    });

    it('ink inside the advance on both sides: nothing is added to the bounding box', () => {
        setDevicePixelRatio(2);
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, -1, 18)));
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = showOnPage(drawReading(drawer, 'jiǎ', ACROSS_RUN));
        stubBoundingBox(group, new DOMRect(110.2, 36.3, 19.6, 12.4));

        const box = drawer.findAboveReadingBox(group, READING_FONT_FAMILY);

        expect(readRectValues(box!)).toEqual([110, 36, 20, 13]);
    });

    // The reading is 40 px of ink squeezed into 34 px (textLength), so its
    // ink past the advance shrinks by 34 / 40 too: 2 → 1.7 and 4 → 3.4.
    it('a squeezed reading (textLength): the ink past the advance scaled by '
        + 'textLength ÷ width', () => {
        setDevicePixelRatio(2);
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(40, 2, 44)));
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = showOnPage(drawReading(drawer, 'zhōngguó', ACROSS_RUN));
        stubBoundingBox(group, new DOMRect(103, 36, 34, 12));

        const box = drawer.findAboveReadingBox(group, READING_FONT_FAMILY);

        expect(group.querySelector('text')!.getAttribute('textLength')).toBe('34');
        // 103 − 1.7 down to 101; 137 + 3.4 up to 140.5.
        expect(readRectValues(box!)).toEqual([101, 36, 39.5, 12]);
    });

    // Pinyin holds Latin letters, so in vertical text it lies on its side:
    // its own direction is down the page.
    it('vertical pinyin, lying on its side: the ink past the advance is added above and '
        + 'below, and across it is the bounding box', () => {
        setDevicePixelRatio(2);
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 1.5, 22)));
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = showOnPage(drawReading(drawer, 'jiǎ', UPRIGHT_RUN, 'vertical-rl'));
        stubBoundingBox(group, new DOMRect(119.8, 59.7, 11.4, 20.6));

        const box = drawer.findAboveReadingBox(group, READING_FONT_FAMILY);

        // x 119.8 down to 119.5, 131.2 up to 131.5; y 59.7 − 1.5 down to 58, 80.3 + 2 up to 82.5.
        expect(readRectValues(box!)).toEqual([119.5, 58, 12, 24.5]);
    });

    // Kana holds no Latin letter, so in vertical text it stands upright; a
    // WebView may give its `text` a box as wide as a Latin font's, wider
    // than the kana, so across it spans half its 11 px either side of the
    // bounding box's centre (126.35). Along the column it gets the
    // ink past its advance like any reading.
    it('vertical furigana, standing upright: across, half its font size either side of '
        + 'the bounding box\'s centre, pushed out to the half pixel', () => {
        setDevicePixelRatio(2);
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 1.5, 22)));
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = showOnPage(drawReading(drawer, 'かん', UPRIGHT_RUN, 'vertical-rl'));
        stubBoundingBox(group, new DOMRect(118.3, 59.2, 16.1, 21.7));

        const box = drawer.findAboveReadingBox(group, READING_FONT_FAMILY);

        // x 121.35 down to 121, 131.35 up to 131.5; along the column the ink past
        // the advance is added too: y 59.2 − 1.5 down to 57.5, 80.9 + 2 up to 83.
        expect(readRectValues(box!)).toEqual([121, 57.5, 10.5, 25.5]);
    });

    it('no 2D context from the canvas: nothing is added for ink, the bounding box pushed out '
        + 'to the half pixel', () => {
        setDevicePixelRatio(2);
        installCanvasContext(null);
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = showOnPage(drawReading(drawer, 'jiǎ', ACROSS_RUN));
        stubBoundingBox(group, new DOMRect(110.2, 36.3, 19.6, 12.4));

        const box = drawer.findAboveReadingBox(group, READING_FONT_FAMILY);

        expect(readRectValues(box!)).toEqual([110, 36, 20, 13]);
    });

    it('a device pixel ratio of 1: each edge pushed out to the whole pixel', () => {
        setDevicePixelRatio(1);
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = showOnPage(drawReading(drawer, 'jiǎ', ACROSS_RUN));
        stubBoundingBox(group, new DOMRect(110.7, 36.6, 19.6, 12.2));

        const box = drawer.findAboveReadingBox(group, READING_FONT_FAMILY);

        // 110.7 down to 110, 130.3 up to 131, 36.6 down to 36, 48.8 up to 49.
        expect(readRectValues(box!)).toEqual([110, 36, 21, 13]);
    });

    it('a group drawn for an empty reading holds no text: no box', () => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = showOnPage(drawReading(drawer, '', ACROSS_RUN));

        expect(group.childElementCount).toBe(0);
        expect(drawer.findAboveReadingBox(group, READING_FONT_FAMILY)).toBeNull();
    });

    it('a group drawn for a run with no client rect holds no text: no box', () => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = showOnPage(drawer.drawReading(buildRectList([]), {
            reading: 'jiǎ',
            baseFontSize: BASE_FONT_SIZE,
        }));

        expect(group.childElementCount).toBe(0);
        expect(drawer.findAboveReadingBox(group, READING_FONT_FAMILY)).toBeNull();
    });

    it('a group no longer on the page: no box, and its bounding box is never read', () => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
        const drawer = new ReadingAidAboveDrawDataSource();
        const group = drawReading(drawer, 'jiǎ', ACROSS_RUN);
        const getBBox = stubBoundingBox(group, new DOMRect(110.2, 36.3, 19.6, 12.4));

        expect(group.isConnected).toBe(false);
        expect(drawer.findAboveReadingBox(group, READING_FONT_FAMILY)).toBeNull();
        expect(getBBox).not.toHaveBeenCalled();
    });
});

describe('drawReading: attributes and edge cases the reader sees', () => {
    function drawWith(options: Record<string, unknown>, rect: DOMRect = ACROSS_RUN, inkWidth = 20): SVGElement {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(inkWidth, 0, inkWidth)));
        const drawer = new ReadingAidAboveDrawDataSource();
        return drawer.drawReading(buildRectList([rect]), options);
    }

    it('no reading given: an empty group, nothing drawn', () => {
        expect(drawWith({ baseFontSize: BASE_FONT_SIZE }).querySelector('text')).toBeNull();
    });

    it('the colour given is the fill; none given is currentColor', () => {
        const given = drawWith({ reading: 'jiǎ', color: '#336699' }).querySelector('text')!;
        const none = drawWith({ reading: 'jiǎ' }).querySelector('text')!;

        expect(given.getAttribute('fill')).toBe('#336699');
        expect(none.getAttribute('fill')).toBe('currentColor');
    });

    it('across: centred anchor, alphabetic baseline', () => {
        const text = drawReading(
            new ReadingAidAboveDrawDataSource(), 'jiǎ', ACROSS_RUN,
        ).querySelector('text')!;

        expect(text.getAttribute('text-anchor')).toBe('middle');
        expect(text.getAttribute('dominant-baseline')).toBe('alphabetic');
    });

    it.each(['vertical-rl', 'vertical-lr'])('%s: right of the column, upright central baseline, centred anchor', (mode) => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));
        const drawer = new ReadingAidAboveDrawDataSource();

        const text = drawReading(drawer, 'かん', UPRIGHT_RUN, mode).querySelector('text')!;

        expect(text.getAttribute('x')).toBe('130');
        expect(text.getAttribute('y')).toBe('70');
        expect(text.getAttribute('dominant-baseline')).toBe('central');
        expect(text.getAttribute('text-anchor')).toBe('middle');
        expect(text.getAttribute('writing-mode')).not.toBeNull();
    });

    it('across, a line box taller than the em box: the reading sits above the em box, '
        + 'half the extra height down from the line top', () => {
        // Line box 24 high at top 50, em 20: glyph top 52, baseline 0.15 em (3) above it.
        const text = drawWith({ reading: 'jiǎ', baseFontSize: BASE_FONT_SIZE }, new DOMRect(100, 50, 40, 24))
            .querySelector('text')!;

        expect(text.getAttribute('y')).toBe('49');
    });

    it.each([
        ['across', 'horizontal-tb', new DOMRect(300, 20, 0, 20), ACROSS_RUN, '120', '47'],
        ['in a column', 'vertical-rl', new DOMRect(140, 200, 20, 0), UPRIGHT_RUN, '130', '70'],
    ])('%s, a character that starts a line, which WebKit also gives an empty box at the end of the '
        + 'line before: drawn at its own box', (_, writingMode, emptyBox, box, x, y) => {
        installCanvasContext(new FakeInkMeasureContext(new FakeTextMetrics(20, 0, 20)));

        const text = new ReadingAidAboveDrawDataSource()
            .drawReading(buildRectList([emptyBox, box]), { reading: 'かん', writingMode, baseFontSize: BASE_FONT_SIZE })
            .querySelector('text')!;

        expect([text.getAttribute('x'), text.getAttribute('y')]).toEqual([x, y]);
    });

    it('a run of empty boxes alone: an empty group, nothing drawn', () => {
        expect(drawWith({ reading: 'jiǎ' }, new DOMRect(100, 50, 0, 20)).querySelector('text')).toBeNull();
    });

    // The marks take half a character, 10 px here.
    it.each([
        ['kana across', 'かん', 'horizontal-tb', ACROSS_RUN, '120', '40'],
        ['kana in a column', 'かん', 'vertical-rl', UPRIGHT_RUN, '135', '70'],
        ['pinyin, which keeps its place', 'jiǎ', 'vertical-rl', UPRIGHT_RUN, '125.5', '70'],
    ])('over characters with emphasis marks: %s, outside the marks', (_, reading, writingMode, run, x, y) => {
        const text = drawWith({
            reading, writingMode, baseFontSize: BASE_FONT_SIZE, isEmphasized: true,
        }, run).querySelector('text')!;

        expect([text.getAttribute('x'), text.getAttribute('y')]).toEqual([x, y]);
    });

    it('a reading exactly as wide as 85% of its run is not squeezed', () => {
        // 40 wide run: the budget is 34, and the reading measures exactly 34.
        const text = drawWith({ reading: 'jiǎ', baseFontSize: BASE_FONT_SIZE }, ACROSS_RUN, 34)
            .querySelector('text')!;

        expect(text.hasAttribute('textLength')).toBe(false);
    });
});
