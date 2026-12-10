/**
 * One line of a footnote's text, built as a page lays it out: a run of
 * collapsible whitespace reads as one space, with none at the line's ends;
 * preserved text is kept as written.
 */
export class FootnoteTextLineEntity {
    private _text: string = '';

    /**
     * Whether a collapsible space here is dropped: true while the line is
     * empty or ends in a collapsed space.
     */
    private _isAtSpace: boolean = true;

    /** The line's text, without the collapsed space it may end in. */
    get text(): string {
        return this._isAtSpace ? this._text.slice(0, -1) : this._text;
    }

    /** Appends [data] under a `white-space` that collapses its runs. */
    appendCollapsible(data: string): void {
        const collapsed = data.replace(/\s+/g, ' ');
        const kept = this._isAtSpace && collapsed.startsWith(' ') ? collapsed.slice(1) : collapsed;
        this._text += kept;
        // Text that adds nothing leaves the line's end where it was.
        if (kept.length > 0) {
            this._isAtSpace = kept.endsWith(' ');
        }
    }

    /** Appends [data] as written, under a `white-space` that preserves it. */
    appendPreserved(data: string): void {
        this._text += data;
        this._isAtSpace = false;
    }
}
