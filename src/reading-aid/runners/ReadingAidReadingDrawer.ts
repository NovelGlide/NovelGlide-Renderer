/** Draws one reading the way a foliate overlayer draw function does. */
export interface ReadingAidReadingDrawer {
    drawReading(rects: DOMRectList, options?: Record<string, unknown>): SVGElement;
}
