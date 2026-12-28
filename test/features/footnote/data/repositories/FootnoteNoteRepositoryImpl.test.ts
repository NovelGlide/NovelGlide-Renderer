import { FootnoteHandler } from '@foliate/footnotes.js';

import type { FoliateBook } from '@src/core/foliate/types/FoliateBook';
import { FootnoteNoteRepositoryImpl } from '@src/features/footnote/data/repositories/FootnoteNoteRepositoryImpl';

import {
    buildBookTextBlockDataSource,
    buildFoliateFixedLayoutDataSource,
    buildFoliateSectionHrefDataSource,
} from '../../../../support/CoreParts';

/**
 * Opening a note with foliate's real `FootnoteHandler`: a link to a file the
 * book leaves out of its spine fails at once and leaves no hidden view behind.
 *
 * Techniques: decision table (how the link is marked x where its file is).
 * `foliate-view` is a stand-in that loads a file with one note in it.
 */

const OPS_NAMESPACE = 'http://www.idpf.org/2007/ops';

/** foliate's `View`, which answers `goTo` with the `load` event. */
class FakeView extends HTMLElement {
    async open(): Promise<void> {}

    async goTo(): Promise<void> {
        const doc = document.implementation.createHTMLDocument();
        doc.body.append(doc.createElement('p'));
        this.dispatchEvent(new CustomEvent('load', { detail: { doc } }));
    }
}

customElements.define('foliate-view', FakeView);

/** The parts of one test: the repository, foliate's handler and what it fires. */
class NoteOpening {
    readonly onBeforeRender = jest.fn();

    readonly onRender = jest.fn();

    private readonly _handler = new FootnoteHandler();

    private readonly _repository = new FootnoteNoteRepositoryImpl(
        this._handler,
        buildFoliateFixedLayoutDataSource(),
        buildFoliateSectionHrefDataSource(),
        buildBookTextBlockDataSource(),
    );

    constructor() {
        this._handler.addEventListener('before-render', this.onBeforeRender);
        this._handler.addEventListener('render', this.onRender);
    }

    /** Taps [link] in a book of one section, where foliate places every file at [index]. */
    open(link: Element, index: number, layout: string, href: string = 'notes.xhtml#n1'): Promise<void> | null {
        const book: Partial<FoliateBook> = {
            sections: [{ id: 'page.xhtml' } as FoliateBook['sections'][number]],
            rendition: { layout },
            // Decoded first, as foliate's own does: a malformed name throws.
            resolveHref: (asked: string) => (
                decodeURI(asked) ? { index, anchor: (doc: Document) => doc.querySelector('p') } : null
            ),
        };
        const event = new CustomEvent('link', { cancelable: true, detail: { a: link, href } });
        return this._repository.openNote(book as FoliateBook, event);
    }
}

function buildMarkedLink(): Element {
    const link = document.createElement('a');
    link.setAttributeNS(OPS_NAMESPACE, 'epub:type', 'noteref');
    return link;
}

function buildSuperscriptLink(): Element {
    const link = document.createElement('a');
    document.createElement('sup').append(link);
    return link;
}

describe.each([
    ['marked as a footnote, in a reflowed book', buildMarkedLink, 'reflowable'],
    ['marked as a footnote, in a fixed-layout book', buildMarkedLink, 'pre-paginated'],
    ['that is only a superscript', buildSuperscriptLink, 'reflowable'],
])('openNote on a link %s', (_, buildLink, layout) => {
    it('fails when the file is not in the spine, and opens no view', async () => {
        const opening = new NoteOpening();

        await expect(opening.open(buildLink(), -1, layout)).rejects.toThrow('The note is not in the spine');

        expect(opening.onBeforeRender).not.toHaveBeenCalled();
    });

    it('renders the note when the file is in the spine', async () => {
        const opening = new NoteOpening();

        await opening.open(buildLink(), 0, layout);

        expect(opening.onRender).toHaveBeenCalledTimes(1);
    });
});

describe('openNote on a link that is no footnote', () => {
    it.each([
        ['to a file outside the spine', 'notes.xhtml#n1'],
        ['whose file name foliate cannot decode', '100%.xhtml'],
    ])('leaves a link %s to foliate', (_, href) => {
        const paragraph = document.createElement('p');
        const link = document.createElement('a');
        paragraph.append(link);

        expect(new NoteOpening().open(link, -1, 'reflowable', href)).toBeNull();
    });
});
