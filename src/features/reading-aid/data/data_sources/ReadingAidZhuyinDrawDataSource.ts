import { SHARED_SVG_NAMESPACE } from '../../../../core/shared/domain/entities/SharedSvgNamespace';
import { ReadingAidZhuyinSyllableEntity, ZHUYIN_NEUTRAL_TONE } from '../../domain/entities/ReadingAidZhuyinSyllableEntity';

// The font `src/sass/main.sass` declares, with the symbols in one weight and the
// 2nd, 3rd and 4th tone marks in a lighter one. Its marks are small, so they are set
// larger than the symbols; the lighter weight then makes the strokes equally thick.
const FONT_FAMILY = 'NovelGlide Zhuyin';
const SYMBOL_WEIGHT = 700;
const TONE_WEIGHT = 400;

// Bopomofo symbol size relative to the base glyph: three of them are a little
// shorter than a glyph's strokes.
const SYMBOL_SCALE = 0.29;

// Where the symbols' axis sits, in ems from the glyph's left edge.
const AXIS_SCALE = 1.2;

// How far below the middle of the glyph's box the middle of the symbols is, in ems,
// so that three symbols end level with the glyph's strokes. The box is as high as the
// font's ascent and descent, so where the glyph sits in it differs a little by font:
// Noto Sans CJK wants 0.11, PingFang 0.04.
const CENTER_OFFSET_SCALE = 0.08;

// From the top of a symbol's em box to its baseline, in symbols.
const SYMBOL_BASELINE_SCALE = 0.88;

// The rest follows a printed school workbook, measured in symbols.

// The space between two symbols; three leave none.
const PAIR_GAP_SCALE = 0.3;

// The em of a 2nd, 3rd or 4th tone mark.
const TONE_SCALE = 1.8;

// How far right of the symbols' axis a 2nd, 3rd or 4th tone mark sits.
const TONE_OFFSET_SCALE = 0.8;

// How far below the last symbol's baseline each mark's baseline is: the strokes of
// ˋ are level with the top of the symbol, and ˊ is the highest.
const TONE_DROP_SCALES: ReadonlyMap<string, number> = new Map([
    ['ˊ', 0.01],
    ['ˇ', 0.12],
    ['ˋ', 0.27],
]);

// Half the width of a symbol and of a tone mark's strokes: each is centred on its anchor.
const HALF_SYMBOL_SCALE = 0.5;
const HALF_TONE_SCALE = 0.26;

/** Draws and locates the zhuyin (注音) readings to the RIGHT of the base character. */
export class ReadingAidZhuyinDrawDataSource {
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
     *   • `left + 1.2em` — the FLOOR. `left` is the true glyph-left edge and a
     *     full-width CJK glyph advances exactly 1em, so this is the glyph's right
     *     edge + a 0.2em clearance, wider than half a symbol. Guarantees no overlap
     *     and is the exact position normal chars want.
     *   • `right − letterSpacing` — the inner edge of the letter-spacing reserve
     *     WE add. For a normal char this equals the glyph right edge (the reserve
     *     starts at the glyph), so the floor wins. But a CJK glyph after a Latin
     *     run gets boundary autospace on the TRAILING side of its box, so here it
     *     sits one autospace further right — and when that exceeds the 0.2em
     *     floor it wins, seating the column in the wider boundary gap.
     * Confirmed on-device: normal chars want the floor; 和 after "Peter Abrahams"
     * wants this second anchor (the floor lands it too far left). Vertical text
     * has no letter spacing, and a CJK glyph's box there is wider than 1.2em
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
        const axisX = Math.max(
            glyphBox.left + baseFontSize * AXIS_SCALE,
            glyphBox.right - letterSpacing,
        );
        const left = axisX - symbolSize * HALF_SYMBOL_SCALE;
        const right = axisX + symbolSize * (TONE_OFFSET_SCALE + HALF_TONE_SCALE);
        return new DOMRect(left, glyphBox.top, right - left, glyphBox.height);
    }

    /**
     * Draw a zhuyin (注音) reading to the RIGHT of the base character — the Taiwan
     * textbook convention. The bopomofo symbols stack vertically beside the glyph
     * and are VERTICALLY CENTERED on it regardless of count (1/2/3 symbols); the
     * tone mark is an attachment that does NOT shift that centering:
     *   • 2nd / 3rd / 4th (ˊ ˇ ˋ) — at the upper right of the bottom symbol,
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
        // `ReadingAidAboveDrawDataSource.drawReading`.
        const baseFontSize = Number(options.baseFontSize) || rect.height;
        const symbolSize = baseFontSize * SYMBOL_SCALE;
        const { base, tone } = ReadingAidZhuyinSyllableEntity.fromReading(reading);
        const symbols = Array.from(base);
        // From one symbol to the next.
        const pitch = symbolSize * (symbols.length === 2 ? 1 + PAIR_GAP_SCALE : 1);
        const stackHeight = symbolSize + (symbols.length - 1) * pitch;

        const letterSpacing = Number(options.letterSpacing) || 0;
        const column = this.findZhuyinColumnBox(rect, baseFontSize, letterSpacing);
        const columnX = column.left + symbolSize * HALF_SYMBOL_SCALE;
        // Vertically center the symbol stack on the char's mid-line, independent of
        // symbol count; first baseline backs out from there.
        const glyphCenterY = rect.top + rect.height / 2 + baseFontSize * CENTER_OFFSET_SCALE;
        const firstBaseline = glyphCenterY - stackHeight / 2 + symbolSize * SYMBOL_BASELINE_SCALE;

        // Base symbols — one centered glyph per row, stacked top-to-bottom.
        symbols.forEach((symbol, i) => {
            g.append(this._makeText(
                symbol,
                columnX,
                firstBaseline + i * pitch,
                symbolSize,
                SYMBOL_WEIGHT,
                color,
            ));
        });

        // Tone mark — placed per textbook convention, not part of the centering.
        this._appendToneMark(
            g,
            tone,
            columnX,
            firstBaseline,
            firstBaseline + (symbols.length - 1) * pitch,
            symbolSize,
            color,
        );

        return g;
    }

    /** Adds the tone mark of a reading to [g]; the 1st tone is unmarked and adds nothing. */
    private _appendToneMark(
        g: SVGElement,
        tone: string,
        columnX: number,
        firstBaseline: number,
        lastBaseline: number,
        symbolSize: number,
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
                SYMBOL_WEIGHT,
                color,
            ));
            return;
        }
        // 2nd / 3rd / 4th: upper-right of the bottom symbol.
        g.append(this._makeText(
            tone,
            columnX + symbolSize * TONE_OFFSET_SCALE,
            lastBaseline + symbolSize * (TONE_DROP_SCALES.get(tone) ?? 0),
            symbolSize * TONE_SCALE,
            TONE_WEIGHT,
            color,
        ));
    }

    private _makeText(
        content: string,
        x: number,
        y: number,
        fontSize: number,
        fontWeight: number,
        color: string,
    ): SVGElement {
        const text = document.createElementNS(SHARED_SVG_NAMESPACE, 'text');
        text.textContent = content;
        text.setAttribute('x', String(x));
        text.setAttribute('y', String(y));
        text.setAttribute('font-family', FONT_FAMILY);
        text.setAttribute('font-weight', String(fontWeight));
        text.setAttribute('font-size', `${fontSize}px`);
        text.setAttribute('fill', color);
        text.setAttribute('text-anchor', 'middle');
        return text;
    }
}
