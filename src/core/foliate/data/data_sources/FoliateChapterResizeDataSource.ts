/**
 * Tells when the chapter in view changes size after it was laid out — web
 * fonts that come in late reflow it while `#container` keeps its size, so the
 * container observer never sees it. foliate counts its pages from the same
 * box (`paginator.js` observes `doc.body` and re-expands on its changes).
 *
 * The first report for a chapter only records its size: foliate sends `load`
 * before it lays the chapter out (the frame is still `display: none`), and
 * the observer's first report comes after that layout, so laying a chapter
 * out after its load is never taken for a change.
 */
export class FoliateChapterResizeDataSource {
    private _observer: ResizeObserver | null = null;

    /** The watched chapter's box at its last report; null until its first. */
    private _recordedBox: DOMRectReadOnly | null = null;

    constructor(private readonly _onResized: () => void) {}

    /**
     * Watches [doc] in place of the chapter watched before. Disconnecting the
     * old observer also drops a report it had queued, so a chapter no longer
     * in view reports nothing.
     */
    watch(doc: Document): void {
        this._observer?.disconnect();
        this._observer = null;
        this._recordedBox = null;
        // A fixed-layout page of an SVG has no `body`: the page draws at a
        // fixed size, and there is no reflow to tell.
        if (doc.body === null) {
            return;
        }
        this._observer = new ResizeObserver(this._recordReport.bind(this));
        this._observer.observe(doc.body);
    }

    private _recordReport(entries: ResizeObserverEntry[]): void {
        const box = entries[entries.length - 1].contentRect;
        const recorded = this._recordedBox;
        this._recordedBox = box;
        if (recorded !== null && (recorded.width !== box.width || recorded.height !== box.height)) {
            this._onResized();
        }
    }
}
