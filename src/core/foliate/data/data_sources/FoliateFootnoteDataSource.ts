import type { FootnoteHandler } from '@foliate/footnotes.js';

/** Asks foliate's `FootnoteHandler` about a link, without opening anything. */
export class FoliateFootnoteDataSource {
    constructor(private readonly _footnoteHandler: FootnoteHandler) {}

    /**
     * Whether a tap on [link] opens a footnote. The handler is given a tap on
     * [link], as foliate's `View` gives it one, and answers with a promise only
     * when it takes the link for a footnote's. That promise waits for the
     * note's place, which the book given here never tells, so no note is opened.
     *
     * The handler reads `epub:type` only through the namespace: give [link] a
     * plain one there first (`BookTextDocumentRepository.copyPlainTypeIntoNamespace`).
     */
    isFootnoteReference(link: Element): boolean {
        const tap = new CustomEvent('link', { detail: { a: link, href: '' } });
        const opening = this._footnoteHandler.handle(
            { resolveHref: () => new Promise(() => {}) },
            tap,
        );
        return opening !== undefined;
    }
}
