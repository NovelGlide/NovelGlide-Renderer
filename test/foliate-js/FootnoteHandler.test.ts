import { FootnoteHandler } from '@foliate/footnotes.js';

import type { FoliateBook } from '@src/core/foliate/types/FoliateBook';

/**
 * What our foliate fork changes in `FootnoteHandler` (`foliate-js/footnotes.js`):
 * a link to a file the book leaves out of its spine fails at once, before a
 * view is opened that would never load.
 *
 * Techniques: decision table (how the link is marked x whether its file is in
 * the spine). `foliate-view` is a stand-in, which only records what it's asked.
 */

const OPS_NAMESPACE = 'http://www.idpf.org/2007/ops';

/** foliate's `View`, which answers `goTo` with the `load` event of a file that holds one note. */
class FakeView extends HTMLElement {
    async open(): Promise<void> {}

    async goTo(): Promise<void> {
        const doc = document.implementation.createHTMLDocument();
        doc.body.append(doc.createElement('p'));
        this.dispatchEvent(new CustomEvent('load', { detail: { doc } }));
    }
}

customElements.define('foliate-view', FakeView);

/** A tap on a link marked as a footnote's, or only drawn as one (a superscript). */
function buildLinkEvent(isMarked: boolean): CustomEvent {
    const link = document.createElement('a');
    if (isMarked) {
        link.setAttributeNS(OPS_NAMESPACE, 'epub:type', 'noteref');
    } else {
        document.createElement('sup').append(link);
    }
    return new CustomEvent('link', { cancelable: true, detail: { a: link, href: 'notes.xhtml#n1' } });
}

/** A book of one section, whose `resolveHref` answers every link with [index]. */
function buildBook(index: number): FoliateBook {
    const book: Partial<FoliateBook> = {
        sections: [{ id: 'page.xhtml' } as FoliateBook['sections'][number]],
        resolveHref: () => ({ index, anchor: (doc: Document) => doc.querySelector('p') }),
    };
    return book as FoliateBook;
}

describe.each([
    ['marked as a footnote', true],
    ['only a superscript', false],
])('A link %s', (_, isMarked) => {
    it('fails when its file is not in the spine, and opens no view', async () => {
        const handler = new FootnoteHandler();
        const onBeforeRender = jest.fn();
        handler.addEventListener('before-render', onBeforeRender);

        await expect(handler.handle(buildBook(-1), buildLinkEvent(isMarked))).rejects.toThrow('spine');

        expect(onBeforeRender).not.toHaveBeenCalled();
    });

    it('is rendered when its file is in the spine', async () => {
        const handler = new FootnoteHandler();
        const onRender = jest.fn();
        handler.addEventListener('render', onRender);

        await handler.handle(buildBook(0), buildLinkEvent(isMarked));

        expect(onRender).toHaveBeenCalledTimes(1);
    });
});
