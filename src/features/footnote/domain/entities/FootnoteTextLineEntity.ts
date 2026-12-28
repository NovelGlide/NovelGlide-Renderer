import { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';

/**
 * One line of a footnote, built as a page lays it out: a run of collapsible
 * whitespace reads as one space, with none at the line's ends; preserved text
 * is kept as written. The book's own ruby splits the line into runs, each
 * with the reading drawn over it.
 */
export class FootnoteTextLineEntity {
    private readonly _runs: ReadingAidFuriganaRunEntity[] = [];

    /** Whether the last run still takes text. */
    private _isRunOpen: boolean = false;

    /** Where the runs of the latest `<ruby>` start in {@link _runs}. */
    private _rubyStart: number = 0;

    /**
     * Whether a collapsible space here is dropped: true while the line is
     * empty or ends in a collapsed space.
     */
    private _isAtSpace: boolean = true;

    /** The line's runs, without the collapsed space the line may end in. */
    get runs(): readonly ReadingAidFuriganaRunEntity[] {
        const last = this._runs.length - 1;
        return this._runs
            .map((run, index) => new ReadingAidFuriganaRunEntity(
                this._isAtSpace && index === last ? run.text.slice(0, -1) : run.text,
                run.reading?.trimEnd() ?? null,
            ))
            .filter((run) => run.text !== '');
    }

    /** Starts a `<ruby>`: its readings go over its own text only. */
    startRuby(): void {
        this.endRun();
        this._rubyStart = this._runs.length;
    }

    /** Ends the open run, so the text after a reading is not under it. */
    endRun(): void {
        this._isRunOpen = false;
    }

    /** Appends [data] under a `white-space` that collapses its runs. */
    appendCollapsible(data: string): void {
        const collapsed = data.replace(/\s+/g, ' ');
        const kept = this._isAtSpace && collapsed.startsWith(' ') ? collapsed.slice(1) : collapsed;
        // Text that adds nothing leaves the line's end where it was.
        if (kept.length > 0) {
            this._appendToRun(kept);
            this._isAtSpace = kept.endsWith(' ');
        }
    }

    /** Appends [data] as written, under a `white-space` that preserves it. */
    appendPreserved(data: string): void {
        this._appendToRun(data);
        this._isAtSpace = false;
    }

    /**
     * Puts [data] over the last text of the ruby, after any reading that text
     * already has. A reading with no text to sit over is dropped.
     */
    appendReading(data: string): void {
        for (let i = this._runs.length - 1; i >= this._rubyStart; i -= 1) {
            const { text, reading } = this._runs[i];
            if (text.trim() !== '') {
                const joined = `${reading ?? ''}${data}`.replace(/\s+/g, ' ').trimStart();
                this._runs[i] = new ReadingAidFuriganaRunEntity(text, joined === '' ? null : joined);
                return;
            }
        }
    }

    private _appendToRun(text: string): void {
        if (this._isRunOpen) {
            const last = this._runs.length - 1;
            this._runs[last] = new ReadingAidFuriganaRunEntity(this._runs[last].text + text, null);
        } else {
            this._runs.push(new ReadingAidFuriganaRunEntity(text, null));
            this._isRunOpen = true;
        }
    }
}
