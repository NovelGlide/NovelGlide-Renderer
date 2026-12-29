import { ReadingAidInkOverhangEntity } from '../../domain/entities/ReadingAidInkOverhangEntity';
import { SHARED_SVG_NAMESPACE } from '../../../../core/shared/domain/entities/SharedSvgNamespace';
import { SHARED_VERTICAL_LINE_ROOM } from '../../../../core/shared/domain/entities/SharedVerticalLineRoom';

/** The `writing-mode` a reading of vertical text is drawn in, whichever way the columns run. */
const VERTICAL_READING_WRITING_MODE = 'vertical-rl';

/**
 * Latin letters, pinyin's tone-marked vowels included. SVG text in vertical
 * writing defaults to `text-orientation: mixed`, which lays these on their
 * side and stands every other character (kana) upright.
 */
const LATIN_LETTER_RE = /[A-Za-zÀ-ɏ]/;

/**
 * How much of its character's width a pinyin reading may take, so that the readings
 * of neighbouring characters keep a gap. Kana needs none, as in a book's own ruby.
 */
const PINYIN_ENVELOPE = 0.85;

/** The room the book's emphasis marks (傍点) take beside their characters, in em of these. */
const EMPHASIS_ROOM = 0.5;

/** How far above its characters a reading of horizontal text stands, in em. */
const HORIZONTAL_GAP = 0.15;

/**
 * Draws, locates and measures the pinyin / Japanese-furigana readings ABOVE
 * the base run (to its right in vertical text). Measures text in one
 * offscreen canvas context, without a layout pass; each measure sets the
 * context's font first, so none depends on the font another left.
 */
export class ReadingAidAboveDrawDataSource {
    // The one offscreen 2D context of the page's reading measures. Created on
    // first use and reused; held for the renderer session (single-page app), no
    // explicit release needed.
    private _measureContext: CanvasRenderingContext2D | null = null;

    /**
     * How wide [reading] is at [fontSizePx] in the generic sans-serif font;
     * 0 when the canvas gives no 2D context. How far an over-long
     * reading is narrowed only needs the width-vs-base RATIO, so the generic font
     * family is an adequate proxy for both the reading and the base glyphs.
     */
    measureReadingWidth(
        reading: string,
        fontSizePx: number,
    ): number {
        const context = this._findMeasureContext();
        if (context === null) {
            return 0;
        }
        context.font = `${fontSizePx}px sans-serif`;
        return context.measureText(reading).width;
    }

    /**
     * The box on the page of the reading [group], drawn by
     * {@link drawReading}, for the read-aloud mark to cut out of the text it
     * inverts; null when [group] holds no reading or is no longer
     * on the page. The drawn `text`'s bounding box, which is the font's box, is
     * reached along the reading's own direction by the ink its glyphs put past
     * their advance. A reading standing upright in vertical text spans half its
     * font size either side of the box's centre across, as a WebView may give it
     * the box of a Latin font, wider than the kana. Every edge is then pushed
     * out to the device pixel grid, where the reading's antialiasing lands. The
     * size, direction and squeeze are read from the attributes the draw wrote,
     * never from the computed style: a page holds up to
     * `MAX_READINGS_PER_PAGE` readings, asked for on each draw of the mark.
     * [fontFamily] is the family the readings inherit.
     */
    findAboveReadingBox(group: SVGElement, fontFamily: string): DOMRect | null {
        const text = this._findReadingTextOnPage(group);
        if (text === null) {
            return null;
        }
        const box = text.getBBox();
        const overhang = this._measureReadingOverhang(text, fontFamily);
        let left = box.x;
        let top = box.y;
        let right = box.x + box.width;
        let bottom = box.y + box.height;
        if (text.getAttribute('writing-mode') === VERTICAL_READING_WRITING_MODE) {
            top -= overhang.start;
            bottom += overhang.end;
            if (this._isKana(text.textContent!)) {
                const centre = (left + right) / 2;
                const halfFontSize = this._readReadingFontSize(text) / 2;
                left = centre - halfFontSize;
                right = centre + halfFontSize;
            }
        } else {
            left -= overhang.start;
            right += overhang.end;
        }
        const ratio = window.devicePixelRatio;
        const pixelLeft = Math.floor(left * ratio) / ratio;
        const pixelTop = Math.floor(top * ratio) / ratio;
        return new DOMRect(
            pixelLeft,
            pixelTop,
            Math.ceil(right * ratio) / ratio - pixelLeft,
            Math.ceil(bottom * ratio) / ratio - pixelTop,
        );
    }

    /**
     * The box on the page of each reading [groups] hold that is on the page
     * ({@link findAboveReadingBox}), in their order; none when none is. The
     * readings set no family, so every one inherits the same: it is read from
     * the computed style of the first one on the page, once for a page of
     * readings, not once per reading.
     */
    findAboveReadingBoxesOf(groups: readonly SVGElement[]): DOMRect[] {
        for (const group of groups) {
            const text = this._findReadingTextOnPage(group);
            if (text !== null) {
                // A drawn reading hangs in the overlayer's svg on the outer page.
                const { fontFamily } = text.ownerDocument.defaultView!.getComputedStyle(text);
                return groups
                    .map((each) => this.findAboveReadingBox(each, fontFamily))
                    .filter((box): box is DOMRect => box !== null);
            }
        }
        return [];
    }

    /**
     * Draw a pinyin / Japanese-furigana reading ABOVE the base run — the
     * conventional ruby position for latin pinyin and kana furigana. A foliate
     * `Overlayer` draw function (`(rects, options) => SVGElement`), re-run on every
     * redraw so it repositions automatically. Emits a single SVG `<text>` via
     * `createElementNS` + `textContent` — never `innerHTML` / `<foreignObject>`.
     * `options.overhang` is how far kana may reach past its characters at each
     * end, in em of theirs; 0 when absent. `options.isEmphasized` puts kana outside
     * the emphasis marks of the characters.
     */
    drawReading(
        rects: DOMRectList,
        options: Record<string, unknown> = {},
    ): SVGElement {
        const reading = String(options.reading ?? '');
        const color = String(options.color ?? 'currentColor');
        const { writingMode } = options;
        const g = document.createElementNS(SHARED_SVG_NAMESPACE, 'g');
        // WebKit gives a character that starts a line an empty box at the end of the line
        // before too.
        const rect = Array.from(rects).find((box) => box.width > 0 && box.height > 0);
        if (!rect || !reading) {
            return g;
        }

        // The base glyph's font-size (px), captured once at annotate time from the
        // parent's computed style and passed via `options.baseFontSize`. Used directly
        // as the reading's scale — NOT recovered from `rect.height ÷ ratio`: in vertical
        // writing a multi-char token's rect can break per-character or as a whole, so a
        // height-derived size mis-scaled the reading (2× / 0.5×). Capturing once (not a
        // per-redraw `getComputedStyle`, which thrashed pagination) keeps the redraw hot
        // path cheap; the value is re-captured on every re-annotate, including after a
        // live font-size change. Falls back to the rect height when absent. The same
        // expression is in `ReadingAidZhuyinDrawDataSource.drawReading`.
        const baseFontSize = Number(options.baseFontSize) || rect.height;
        const readingFontSize = baseFontSize * this._readScale(reading, writingMode);

        const text = document.createElementNS(SHARED_SVG_NAMESPACE, 'text');
        text.textContent = reading;
        text.setAttribute('fill', color);
        text.setAttribute('font-size', `${readingFontSize}px`);
        text.setAttribute('text-anchor', 'middle');

        const emphasisRoom = options.isEmphasized && this._isKana(reading)
            ? EMPHASIS_ROOM * baseFontSize
            : 0;
        const spanExtent = this._placeText(
            text,
            rect,
            writingMode,
            readingFontSize,
            baseFontSize,
            emphasisRoom,
        );
        const overhang = Number(options.overhang ?? 0) * baseFontSize;
        const maxExtent = this._isKana(reading)
            ? spanExtent + 2 * overhang
            : spanExtent * PINYIN_ENVELOPE;
        this._capReadingExtent(text, reading, readingFontSize, maxExtent);
        this._pinKanaAdvance(text, reading, readingFontSize);

        g.append(text);
        return g;
    }

    /**
     * The size of [reading] against its characters. Kana in vertical text is as big as the
     * book's own ruby (`rt` in `book-content.sass`), which it stands in one line with.
     */
    private _readScale(reading: string, writingMode: unknown): number {
        const isVertical = writingMode === 'vertical-rl' || writingMode === 'vertical-lr';
        return isVertical && this._isKana(reading) ? 0.5 : 0.55;
    }

    /**
     * Seats [text] against [rect] and returns the base run's advance along the
     * reading's own flow axis — the extent the reading must fit inside.
     * Horizontal: the run's width; vertical: its height (the stacked-glyph
     * column). `rect.width` in vertical mode is the cross-axis font content
     * box, NOT the advance, so it must not feed the cap. The reading stands at least
     * [emphasisRoom] px off its characters.
     */
    private _placeText(
        text: SVGTextElement,
        rect: DOMRect,
        writingMode: unknown,
        readingFontSize: number,
        baseFontSize: number,
        emphasisRoom: number,
    ): number {
        if (writingMode === 'vertical-rl' || writingMode === 'vertical-lr') {
            // Vertical text: the reading stands RIGHT of its base column, as the
            // book's own ruby does. Kana stands past the room for a highlight's line.
            // Pinyin keeps none: in Chinese the line runs left of the characters, so
            // the room would only push the pinyin into the next column's line. The glyph's
            // right edge is half an em from the box's middle, NOT the box's own edge:
            // `rect.width` is the font's content box, about 1em in some fonts and
            // 1.45em in Android's Noto CJK.
            const glyphRight = rect.left + (rect.width + baseFontSize) / 2;
            const lineRoom = this._isKana(text.textContent!)
                ? SHARED_VERTICAL_LINE_ROOM
                : 0;
            const readingLeft = glyphRight + Math.max(lineRoom, emphasisRoom);
            text.setAttribute('x', String(readingLeft + readingFontSize * 0.5));
            text.setAttribute('y', String(rect.top + rect.height / 2));
            // The reading stands upright or lies on its side by its characters
            // (`_isKana`).
            text.setAttribute('writing-mode', VERTICAL_READING_WRITING_MODE);
            text.setAttribute('dominant-baseline', 'central');
            return rect.height;
        }
        // Horizontal text: readings sit just above the base glyphs, anchored to
        // the glyph box (the em box, vertically centered in the inflated line
        // box) rather than the line-box top, else the reading floats far above
        // the characters.
        const glyphTop = rect.top + (rect.height - baseFontSize) / 2;
        text.setAttribute('x', String(rect.left + rect.width / 2));
        const gap = Math.max(HORIZONTAL_GAP * baseFontSize, emphasisRoom);
        text.setAttribute('y', String(glyphTop - gap));
        text.setAttribute('dominant-baseline', 'alphabetic');
        return rect.width;
    }

    /**
     * Squeezes a reading longer than [maxExtent] into it, so that it doesn't run
     * into the reading beside it. Shorter readings keep their natural size (no
     * stretching). `textLength` constrains the inline-progression advance, which
     * is whichever axis the text flows.
     */
    private _capReadingExtent(
        text: SVGTextElement,
        reading: string,
        readingFontSize: number,
        maxExtent: number,
    ): void {
        const naturalExtent = this.measureReadingWidth(reading, readingFontSize);
        if (naturalExtent > maxExtent) {
            text.setAttribute('textLength', String(maxExtent));
            text.setAttribute('lengthAdjust', 'spacingAndGlyphs');
        }
    }

    /**
     * Holds upright kana that wasn't squeezed to 1em a character. iOS WebKit advances a
     * small one by up to 1 px more in vertical SVG text, so that a reading as long as its
     * characters ran into the next.
     */
    private _pinKanaAdvance(
        text: SVGTextElement,
        reading: string,
        readingFontSize: number,
    ): void {
        const isUpright = text.hasAttribute('writing-mode') && this._isKana(reading);
        if (isUpright && !text.hasAttribute('textLength')) {
            text.setAttribute('textLength', String(reading.length * readingFontSize));
            text.setAttribute('lengthAdjust', 'spacing');
        }
    }

    /**
     * The `text` of the reading [group] holds while [group] is on the page;
     * null when it holds none (`drawReading` draws an empty group for an
     * empty reading or a run with no box) or foliate has taken it off.
     */
    private _findReadingTextOnPage(group: SVGElement): SVGTextElement | null {
        return group.isConnected ? group.querySelector('text') : null;
    }

    /** The font size `drawReading` wrote on the `text` of a reading, in CSS px. */
    private _readReadingFontSize(text: SVGTextElement): number {
        // `drawReading` writes it on every `text` it draws.
        return parseFloat(text.getAttribute('font-size')!);
    }

    /**
     * How far the glyphs of the reading [text] draws reach past its advance
     * along its own direction (a j's tail before the first letter), measured in
     * its own size and [fontFamily], and scaled as `textLength` squeezes the
     * reading. Nothing when the canvas gives no 2D context.
     */
    private _measureReadingOverhang(
        text: SVGTextElement,
        fontFamily: string,
    ): ReadingAidInkOverhangEntity {
        const context = this._findMeasureContext();
        if (context === null) {
            return new ReadingAidInkOverhangEntity(0, 0);
        }
        context.font = `${this._readReadingFontSize(text)}px ${fontFamily}`;
        // An element's text content is never null.
        const ink = context.measureText(text.textContent!);
        const squeezedLength = text.getAttribute('textLength');
        const scale = squeezedLength === null ? 1 : Number(squeezedLength) / ink.width;
        return new ReadingAidInkOverhangEntity(
            Math.max(0, ink.actualBoundingBoxLeft) * scale,
            Math.max(0, ink.actualBoundingBoxRight - ink.width) * scale,
        );
    }

    /** Whether [reading] is kana (upright in vertical text), not pinyin (on its side). */
    private _isKana(reading: string): boolean {
        return !LATIN_LETTER_RE.test(reading);
    }

    /**
     * The 2D context to measure text in; null when the canvas gives none, and
     * asked of the canvas again on the next call.
     */
    private _findMeasureContext(): CanvasRenderingContext2D | null {
        this._measureContext ??= document.createElement('canvas').getContext('2d');
        return this._measureContext;
    }
}
