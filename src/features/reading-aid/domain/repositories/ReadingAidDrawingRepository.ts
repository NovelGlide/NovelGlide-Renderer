/**
 * How the reading aid draws a reading on foliate's overlayer and measures
 * one: SVG built with `createElementNS` and `textContent`, never HTML, and
 * text measured on an offscreen canvas, with no layout pass.
 */
export interface ReadingAidDrawingRepository {
    /**
     * Draws a pinyin or furigana reading above the base run (right of it in
     * vertical text): a foliate overlayer draw function, run again on every
     * redraw. [options] holds `reading`, `color`, `writingMode` and the sizes.
     */
    drawAboveReading(rects: DOMRectList, options?: Record<string, unknown>): SVGElement;

    /** Draws a zhuyin reading right of the base character, as the above draw is run. */
    drawZhuyinReading(rects: Iterable<DOMRect>, options?: Record<string, unknown>): SVGElement;

    /**
     * The boxes of the above readings drawn as [groups], in page coordinates;
     * none for a group foliate drew empty or took off.
     */
    findAboveReadingBoxesOf(groups: readonly SVGElement[]): DOMRect[];

    /**
     * The box of the zhuyin column beside a character whose box is
     * [glyphBox], where {@link drawZhuyinReading} draws it.
     */
    findZhuyinColumnBox(glyphBox: DOMRect, baseFontSize: number, letterSpacing: number): DOMRect;

    /**
     * How wide [reading] is at [fontSizePx] in the generic sans-serif font;
     * 0 when no canvas measures.
     */
    measureReadingWidth(reading: string, fontSizePx: number): number;
}
