import { SHARED_SVG_NAMESPACE } from '../../../../core/shared/domain/entities/SharedSvgNamespace';
import type { ReadingAidReadingDrawer } from './ReadingAidReadingDrawer';
import { ReadingAidZhuyinSplitter, ZHUYIN_NEUTRAL_TONE } from './ReadingAidZhuyinSplitter';

// Bopomofo symbol size relative to the base glyph.
const SYMBOL_SCALE = 0.4;

// How far right of the symbols' axis a 2nd, 3rd or 4th tone mark sits, in symbols.
const TONE_OFFSET_SCALE = 0.55;

// Half a symbol's width, in symbols: each symbol and tone mark is centred on its anchor.
const HALF_SYMBOL_SCALE = 0.5;

/** Draws and locates the zhuyin (注音) readings to the RIGHT of the base character. */
export class ReadingAidZhuyinDrawer implements ReadingAidReadingDrawer {
    private readonly _splitter = new ReadingAidZhuyinSplitter();

    /**
     * The column a zhuyin reading takes beside a character whose box is
     * [glyphBox], set in a [baseFontSize] px font with [letterSpacing] px of
     * spacing after it: from the left of its symbols to the right of a tone
     * mark beside them, as high as the box. {@link drawReading} draws in
     * it and the read-aloud mark reaches over it, so the two
     * never disagree on where the zhuyin is.
     *
     * The symbols' axis sits in the trailing reserve, just right of the glyph.
     * Two anchors, take whichever is further right:
     *   • `left + 1.25em` — the FLOOR. `left` is the true glyph-left edge and a
     *     full-width CJK glyph advances exactly 1em, so this is the glyph's right
     *     edge + a 0.25em clearance. Guarantees no overlap and is the exact
     *     position normal chars want.
     *   • `right − letterSpacing` — the inner edge of the letter-spacing reserve
     *     WE add. For a normal char this equals the glyph right edge (the reserve
     *     starts at the glyph), so the floor wins. But a CJK glyph after a Latin
     *     run gets boundary autospace on the TRAILING side of its box, so here it
     *     sits one autospace further right — and when that exceeds the 0.25em
     *     floor it wins, seating the column in the wider boundary gap.
     * Confirmed on-device: normal chars want the floor; 和 after "Peter Abrahams"
     * wants this second anchor (the floor lands it too far left). Vertical text
     * has no letter spacing, and a CJK glyph's box there is wider than 1.25em
     * (WebKit about 1.39em, Android's Noto CJK about 1.45em), so the axis lands
     * on the box's right edge and the column reaches past it, into the gap
     * before the next column.
     */
    findZhuyinColumnBox(
        glyphBox: DOMRect,
        baseFontSize: number,
        letterSpacing: number,
    ): DOMRect {
        const symbolSize = baseFontSize * SYMBOL_SCALE;
        const axisX = Math.max(glyphBox.left + baseFontSize * 1.25, glyphBox.right - letterSpacing);
        const left = axisX - symbolSize * HALF_SYMBOL_SCALE;
        const right = axisX + symbolSize * (TONE_OFFSET_SCALE + HALF_SYMBOL_SCALE);
        return new DOMRect(left, glyphBox.top, right - left, glyphBox.height);
    }

    /**
     * Draw a zhuyin (注音) reading to the RIGHT of the base character — the Taiwan
     * textbook convention. The bopomofo symbols stack vertically beside the glyph
     * and are VERTICALLY CENTERED on it regardless of count (1/2/3 symbols); the
     * tone mark is an attachment that does NOT shift that centering:
     *   • 2nd / 3rd / 4th (ˊ ˇ ˋ) — to the right of the bottom symbol,
     *   • neutral (˙) — above the top symbol,
     *   • 1st — unmarked.
     * A foliate `Overlayer` draw function (`(rects, options) => SVGElement`), re-run
     * on every redraw. Emits SVG `<text>` via `createElementNS` + `textContent`
     * only — never `innerHTML` / `<foreignObject>`.
     *
     * The right-side column needs horizontal room (else it overlaps the next
     * character); `ReadingAidService` reserves it with `letter-spacing` via the
     * `reader-reading-aid-zhuyin` root class.
     */
    drawReading(
        rects: DOMRectList,
        options: Record<string, unknown> = {},
    ): SVGElement {
        const reading = String(options.reading ?? '');
        const color = String(options.color ?? 'currentColor');
        const g = document.createElementNS(SHARED_SVG_NAMESPACE, 'g');
        const [rect] = Array.from(rects);
        if (!rect || !reading) {
            return g;
        }

        // The base glyph's font-size (px), captured once at annotate time and passed
        // via `options.baseFontSize`; falls back to the rect height when absent. The
        // same expression, with the reason it is not derived from the rect, is in
        // `ReadingAidAboveDrawer.drawReading`.
        const baseFontSize = Number(options.baseFontSize) || rect.height;
        const symbolSize = baseFontSize * SYMBOL_SCALE;
        const { base, tone } = this._splitter.splitZhuyin(reading);
        const symbols = Array.from(base);
        const count = Math.max(symbols.length, 1);

        const letterSpacing = Number(options.letterSpacing) || 0;
        const column = this.findZhuyinColumnBox(rect, baseFontSize, letterSpacing);
        const columnX = column.left + symbolSize * HALF_SYMBOL_SCALE;
        // Vertically center the symbol stack on the char's mid-line, independent of
        // symbol count; first baseline backs out from there. Nudge a touch below
        // the line-box center — the bopomofo visual mass otherwise reads high.
        const glyphCenterY = rect.top + rect.height / 2 + baseFontSize * 0.1;
        const firstBaseline = glyphCenterY - (count * symbolSize) / 2 + symbolSize * 0.8;

        // Base symbols — one centered glyph per row, stacked top-to-bottom.
        symbols.forEach((symbol, i) => {
            g.append(this._makeText(
                symbol,
                columnX,
                firstBaseline + i * symbolSize,
                symbolSize,
                color,
            ));
        });

        // Tone mark — placed per textbook convention, not part of the centering.
        this._appendToneMark(
            g,
            tone,
            column.right,
            columnX,
            firstBaseline,
            symbolSize,
            count,
            color,
        );

        return g;
    }

    /** Adds the tone mark of a reading to [g]; the 1st tone is unmarked and adds nothing. */
    private _appendToneMark(
        g: SVGElement,
        tone: string,
        columnRight: number,
        columnX: number,
        firstBaseline: number,
        symbolSize: number,
        count: number,
        color: string,
    ): void {
        if (!tone) {
            return;
        }
        if (tone === ZHUYIN_NEUTRAL_TONE) {
            // Neutral tone: a dot just above the top symbol (not a full row up).
            g.append(this._makeText(
                tone,
                columnX,
                firstBaseline - symbolSize * 0.5,
                symbolSize,
                color,
            ));
            return;
        }
        // 2nd / 3rd / 4th: upper-right of the bottom symbol. The upward nudge
        // scales with symbol count so a 3-symbol stack (ㄆㄧㄥˊ) lifts the mark
        // toward the top-right corner, while 1-/2-symbol stacks barely move.
        g.append(this._makeText(
            tone,
            columnRight - symbolSize * HALF_SYMBOL_SCALE,
            firstBaseline + (count - 1) * symbolSize - symbolSize * 0.1 * count,
            symbolSize,
            color,
        ));
    }

    private _makeText(
        content: string,
        x: number,
        y: number,
        fontSize: number,
        color: string,
    ): SVGElement {
        const text = document.createElementNS(SHARED_SVG_NAMESPACE, 'text');
        text.textContent = content;
        text.setAttribute('x', String(x));
        text.setAttribute('y', String(y));
        text.setAttribute('font-size', `${fontSize}px`);
        text.setAttribute('fill', color);
        text.setAttribute('text-anchor', 'middle');
        return text;
    }
}
