import type { FootnoteHandler } from '@foliate/footnotes.js';

import { SHARED_OPS_NAMESPACE } from '../../../shared/domain/entities/SharedOpsNamespace';

/** Asks foliate's `FootnoteHandler` about a link, without opening anything. */
export class FoliateFootnoteDataSource {
    constructor(private readonly _footnoteHandler: FootnoteHandler) {}

    /**
     * Whether foliate takes [link] for a footnote's when it is tapped. The
     * handler is given a tap on [link], as foliate's `View` gives it one, and
     * answers with a promise only when it does. That promise waits for the
     * note's place, which the book given here never tells, so no note is opened.
     *
     * The handler reads `epub:type` only through the namespace, so a plain one
     * (a document parsed as HTML) is put there while it is asked, and taken
     * away again: left there, it would switch on the book's own rules for it
     * (`a[epub|type~="noteref"]`), and the text would move.
     */
    isFootnoteReference(link: Element): boolean {
        const plain = link.getAttribute('epub:type');
        const isPlainOnly = plain !== null && !link.hasAttributeNS(SHARED_OPS_NAMESPACE, 'type');
        if (isPlainOnly) {
            link.setAttributeNS(SHARED_OPS_NAMESPACE, 'epub:type', plain);
        }
        const opening = this._footnoteHandler.handle(
            { resolveHref: () => new Promise(() => {}) },
            new CustomEvent('link', { detail: { a: link, href: '' } }),
        );
        if (isPlainOnly) {
            link.removeAttributeNS(SHARED_OPS_NAMESPACE, 'type');
        }
        return opening !== undefined;
    }
}
