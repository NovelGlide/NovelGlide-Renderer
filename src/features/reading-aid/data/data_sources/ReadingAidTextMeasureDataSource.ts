/**
 * Measures text in one offscreen canvas context, without a layout pass. Each
 * measure sets the context's font first, so none depends on the font another
 * left.
 */
export class ReadingAidTextMeasureDataSource {
    // The one offscreen 2D context of the page's reading measures. Created on
    // first use and reused; held for the renderer session (single-page app), no
    // explicit release needed.
    private _measureContext: CanvasRenderingContext2D | null = null;

    /**
     * The 2D context to measure text in; null when the canvas gives none, and
     * asked of the canvas again on the next call.
     */
    getMeasureContext(): CanvasRenderingContext2D | null {
        this._measureContext ??= document.createElement('canvas').getContext('2d');
        return this._measureContext;
    }

    // The over-long / extent budget decisions only need the width-vs-base RATIO,
    // so the generic font family is an adequate proxy for both the reading and
    // the base glyphs.
    measureReadingWidth(
        reading: string,
        fontSizePx: number,
    ): number {
        const context = this.getMeasureContext();
        if (context === null) {
            return 0;
        }
        context.font = `${fontSizePx}px sans-serif`;
        return context.measureText(reading).width;
    }
}
