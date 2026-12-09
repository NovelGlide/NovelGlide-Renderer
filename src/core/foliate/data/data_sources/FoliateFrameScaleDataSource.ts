/**
 * Reads how much the frame a section document sits in is scaled on screen.
 * Foliate's `FixedLayout` draws a page at its own size and shrinks or grows
 * the `iframe` with a CSS `transform` to fit the screen (gotcha #43), so what
 * the document reports in its own pixels (a pointer's `clientX`, a range's
 * rects) is that many times a screen pixel. The paginator's frame is never
 * scaled: its scale is 1.
 */
export class FoliateFrameScaleDataSource {
    /**
     * The scale of the frame [doc] is in: its box on screen over its own
     * layout size. 1 for a document in no frame, and for a frame with no size
     * to compare, as one not laid out yet.
     */
    readScale(doc: Document): number {
        const frame = doc.defaultView?.frameElement ?? null;
        if (frame === null || frame.clientWidth === 0) {
            return 1;
        }
        return frame.getBoundingClientRect().width / frame.clientWidth;
    }
}
