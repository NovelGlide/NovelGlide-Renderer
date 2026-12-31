import type { Overlayer, OverlayerDrawFn } from '@foliate/overlayer.js';

/**
 * Colours what is drawn over the text on foliate's overlayer by what is behind that
 * text: each stretch of a mark with another background of the book's under it is
 * judged by itself. Every draw function made here judges on each draw, and
 * {@link recolorMarks} does again what is drawn already.
 */
export interface TextMarkColorRepository {
    /**
     * A draw function for a mark of [range] filled with [color] under its text, over
     * the boxes [findBoxes] gives of each stretch, all its own when left out.
     */
    buildFillDrawFn(
        range: Range,
        color: string,
        findBoxes?: (stretch: Range) => Iterable<DOMRect>,
    ): OverlayerDrawFn;

    /**
     * A draw function for lines or frames of [color] along [range], which [drawShape]
     * draws at the boxes [findBoxes] gives of each stretch, all its own when left out.
     */
    buildLineDrawFn(
        range: Range,
        color: string,
        drawShape: OverlayerDrawFn,
        findBoxes?: (stretch: Range) => Iterable<DOMRect>,
    ): OverlayerDrawFn;

    /**
     * The same where only the boxes foliate hands over are known, not the range: those
     * of a text of the document [findDocument] gives at the time.
     */
    buildLineDrawFnAtBoxes(
        findDocument: () => Document,
        color: string,
        drawShape: OverlayerDrawFn,
    ): OverlayerDrawFn;

    /** Runs [recolor] just before the next paint. */
    recolorBeforeNextPaint(recolor: () => void): void;

    /** Colours every mark on [overlayers] again, by the text and the page as they are now. */
    recolorMarks(overlayers: readonly Overlayer[]): void;
}
