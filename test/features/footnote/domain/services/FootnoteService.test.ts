import { FootnoteNoteRepositoryImpl } from '@src/features/footnote/data/repositories/FootnoteNoteRepositoryImpl';
// tapping a note's number opens the panel with the note's text;
// the panel offers "go to" only while the note's content is still on the page
// (an endnote, an unmarked note), never for content marked as a footnote,
// which the page does not show.
//
// foliate's `FootnoteHandler` is replaced by a fake: it decides which links
// open the panel and renders the target in a temporary view, both inside
// foliate. The fake records what the tapped link looks like at the moment
// `handle()` is called and lets each test fire the `render` foliate fires.
// The book is a fake shaped like foliate's `EPUB`: `resolveHref` gives the
// section index and an `anchor` that finds the target in a document, and
// each section parses its own document with `createDocument()`.

jest.mock('@foliate/view.js', () => ({ View: jest.fn() }));

jest.mock('@foliate/footnotes.js', () => {
    const OPS_NS = 'http://www.idpf.org/2007/ops';
    class FakeFootnoteHandler extends EventTarget {
        static instances: FakeFootnoteHandler[] = [];

        /** The tapped link's namespaced `epub:type`, read when `handle()` is called. */
        typeAtHandle: Array<string | null> = [];

        /** The book each `handle()` call was given. */
        booksAtHandle: unknown[] = [];

        result: Promise<void> | undefined = Promise.resolve();

        constructor() {
            super();
            FakeFootnoteHandler.instances.push(this);
        }

        handle(book: unknown, e: CustomEvent): Promise<void> | undefined {
            this.booksAtHandle.push(book);
            this.typeAtHandle.push(e.detail.a.getAttributeNS(OPS_NS, 'type'));
            return this.result;
        }
    }
    return { FootnoteHandler: FakeFootnoteHandler };
});

import { FootnoteHostRepositoryImpl } from '@src/features/footnote/data/repositories/FootnoteHostRepositoryImpl';
import { FootnoteHandler } from '@foliate/footnotes.js';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FootnoteService } from '@src/features/footnote/domain/services/FootnoteService';
import type { FoliateHrefTarget } from '@src/core/foliate/types/FoliateHrefTarget';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { buildBookTextBlockDataSource, buildBookTextDocumentRepository, buildFoliateFixedLayoutDataSource, buildFoliateSectionHrefDataSource } from '../../../../support/CoreParts';

const OPS = 'http://www.idpf.org/2007/ops';
const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const mockSend = flutterChannelDataSource.sendMock;

/** A `FootnoteService` over the fake channel and a fresh fake `FootnoteHandler`, built as the container builds it. */
function buildFootnoteService(): FootnoteService {
    return new FootnoteService(
        new FootnoteHostRepositoryImpl(flutterChannelDataSource),
        new FootnoteNoteRepositoryImpl(new FootnoteHandler(), buildFoliateFixedLayoutDataSource(), buildFoliateSectionHrefDataSource(), buildBookTextBlockDataSource()),
        buildBookTextDocumentRepository(),
    );
}

/** The fake handler the service under test created. */
function findHandlerOf(): any {
    // The mocked module's class keeps every instance it made.
    const instances: any[] = Reflect.get(FootnoteHandler, 'instances');
    return instances[instances.length - 1];
}

function buildXhtml(bodyHtml: string): Document {
    return new DOMParser().parseFromString(
        `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="${OPS}">`
        + `<head><title>t</title></head><body>${bodyHtml}</body></html>`,
        'application/xhtml+xml',
    );
}

/** A document parsed as HTML, as a section is on iOS (gotcha #17): `epub:type` keeps no namespace. */
function buildHtml(bodyHtml: string): Document {
    return new DOMParser().parseFromString(
        `<html><head><title>t</title></head><body>${bodyHtml}</body></html>`,
        'text/html',
    );
}

/** Where an href leads: the section 0, and the element its fragment names (the section's start with no fragment). */
class FakeNotesHrefTarget implements FoliateHrefTarget {
    readonly index = 0;

    readonly anchor: (doc: Document) => Element | null | 0;

    constructor(href: string) {
        const [, hash] = href.split('#');
        this.anchor = hash ? (doc: Document) => doc.getElementById(hash) : () => 0;
    }
}

/** The one section of a book, which parses its own document. */
class FakeNotesSection {
    readonly id = 'notes.xhtml';

    /** How the notes file is laid out, as our foliate fork gives every section of an EPUB. */
    layout = 'reflowable';

    createDocument?: jest.Mock;

    constructor(section: () => Promise<Document>) {
        this.createDocument = jest.fn(section);
    }
}

/** A view the service attaches to: it fires the events a foliate view does, and holds a book. */
class FakeBookView extends EventTarget {
    constructor(readonly book: unknown, readonly isFixedLayout: boolean = false) {
        super();
    }
}

/** A book whose only section is the notes file; `resolveHref` anchors as foliate's `EPUB.resolveHref` does. */
class FakeNotesBook {
    readonly sections: FakeNotesSection[];

    readonly resolveHref = jest.fn((href: string) => new FakeNotesHrefTarget(href));

    constructor(section: () => Promise<Document>) {
        this.sections = [new FakeNotesSection(section)];
    }
}

/** The paginator of a temporary view, which answers [getContents]. */
class FakeTempRenderer {
    constructor(readonly getContents: () => unknown[]) {}
}

/**
 * A book whose only section is the notes file; [section] answers its
 * document. As foliate's `EPUB.resolveHref` does, an href with no fragment
 * anchors at 0, the section's start.
 */
function buildBookOf(section: () => Promise<Document>): FakeNotesBook {
    return new FakeNotesBook(section);
}

/** A view the service attaches to, holding [book]; a fixed-layout one when [isFixedLayout]. */
function findViewOf(book: unknown, isFixedLayout: boolean = false): FakeBookView {
    return new FakeBookView(book, isFixedLayout);
}

/** Fires the `link` event foliate's view fires when a link is tapped. */
function tap(view: EventTarget, a: Element, href: string): void {
    view.dispatchEvent(new CustomEvent('link', { detail: { a, href }, cancelable: true }));
}

/**
 * A temporary view in the page, as the service appends it, whose renderer
 * answers [getContents]; [resolveNavigation] says which section an href is in
 * (the first, unless a test says otherwise).
 */
function findTempViewOf(
    getContents: () => unknown[],
    resolveNavigation: (href: string) => { index: number } | undefined = () => ({ index: 0 }),
): HTMLElement {
    const view = Object.assign(document.createElement('div'), {
        renderer: new FakeTempRenderer(getContents),
        resolveNavigation,
    });
    document.body.appendChild(view);
    return view;
}

/** Fires foliate's `render` for [href] with [view]. */
function fireRender(href: string, view: HTMLElement): void {
    findHandlerOf().dispatchEvent(new CustomEvent('render', {
        detail: { view, href, type: 'footnote', hidden: true, target: null },
    }));
}

/** Fires foliate's `render` with a temporary view whose body text is [text]; returns the view. */
function render(href: string, text: string): HTMLElement {
    const doc = buildHtml(`<p>${text}</p>`);
    const view = findTempViewOf(() => [new FakeLoadedContent(doc, 0)]);
    fireRender(href, view);
    return view;
}

async function flush(): Promise<void> {
    for (let i = 0; i < 5; i += 1) {
        await new Promise((resolve) => { setTimeout(resolve, 0); });
    }
}

function listMessages(route: string): unknown[] {
    return mockSend.mock.calls.filter(([r]) => r === route).map(([, data]) => data);
}

/** The data of a `footnoteContent` message. */
interface FootnoteContentMessage {
    href: string;
    runs: FootnoteRunMessage[];
    isTargetOnPage: boolean;
}

/** One run of a `footnoteContent` message. */
interface FootnoteRunMessage {
    text: string;
    reading: string | null;
}

/** The runs of a one-line note with no ruby. */
function buildPlainRuns(text: string): FootnoteRunMessage[] {
    return [{ text, reading: null }];
}

/** Runs written as `[text, reading]` pairs. */
function buildRuns(...pairs: Array<[string, string | null]>): FootnoteRunMessage[] {
    return pairs.map(([text, reading]) => ({ text, reading }));
}

/** The text of [runs] without their readings. */
function joinRunTexts(runs: FootnoteRunMessage[]): string {
    return runs.map((run) => run.text).join('');
}

function listFootnoteContents(): unknown[] {
    return listMessages('footnoteContent');
}

/** Opens the panel for `notes.xhtml#fn1` in a book whose notes file is [notes]; a fixed-layout one when [isFixedLayout]. */
async function openNote(
    notes: () => Promise<Document>,
    isFixedLayout: boolean = false,
    resolveIndex: (href: string) => number | null = () => 0,
): Promise<unknown[]> {
    const service = buildFootnoteService();
    const book = buildBookOf(notes);
    if (isFixedLayout) {
        book.sections[0].layout = 'pre-paginated';
    }
    // The spine check and the fixed-layout check ask foliate where the target
    // is first; the note's own lookups after them find it in the notes file.
    const resolveFirst = (href: string): FakeNotesHrefTarget | null => {
        const index = resolveIndex(href);
        return index === null ? null : Object.assign(new FakeNotesHrefTarget(href), { index });
    };
    book.resolveHref.mockImplementationOnce(resolveFirst).mockImplementationOnce(resolveFirst);
    const view = findViewOf(book, isFixedLayout);
    service.attachToView(view);
    const chapter = buildXhtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');
    tap(view, chapter.querySelector('a') as Element, 'notes.xhtml#fn1');
    await flush();
    render('notes.xhtml#fn1', 'The note.');
    await flush();
    return listFootnoteContents();
}

describe('FootnoteService', () => {
    let warn: jest.SpyInstance;
    let log: jest.SpyInstance;

    beforeEach(() => {
        mockSend.mockClear();
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
        log.mockRestore();
    });

    describe('attaching to a view', () => {
        /** A service attached to a fresh view of a book with an empty notes file. */
        function attachNew(): { service: FootnoteService; view: EventTarget } {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('')));
            service.attachToView(view as never);
            return { service, view };
        }

        it('the same view attached twice listens once: a footnote tap opens the panel once', () => {
            const { service, view } = attachNew();
            service.attachToView(view as never);
            const chapter = buildXhtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');

            tap(view, chapter.querySelector('a') as Element, 'notes.xhtml#fn1');

            expect(listMessages('footnoteClick')).toHaveLength(1);
            expect(log.mock.calls.filter(([message]) => message === '[Footnote] attachToView')).toHaveLength(1);
        });

        it('a link foliate takes as a footnote is logged as intercepted', () => {
            const { view } = attachNew();
            const chapter = buildXhtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');

            tap(view, chapter.querySelector('a') as Element, 'notes.xhtml#fn1');

            expect(log).toHaveBeenCalledWith('[Footnote] handler intercepted (footnote detected)');
            expect(log).not.toHaveBeenCalledWith('[Footnote] not a footnote, falling through');
        });

        it('a link foliate does not take falls through: logged, and no panel opens', () => {
            const { view } = attachNew();
            findHandlerOf().result = undefined;
            const chapter = buildXhtml('<p>Text<a href="ch2.xhtml">next</a>.</p>');

            tap(view, chapter.querySelector('a') as Element, 'ch2.xhtml');

            expect(log).toHaveBeenCalledWith('[Footnote] not a footnote, falling through');
            expect(log).not.toHaveBeenCalledWith('[Footnote] handler intercepted (footnote detected)');
            expect(listMessages('footnoteClick')).toEqual([]);
        });
    });

    describe('the tapped link, before foliate decides whether it opens the panel', () => {
        it('a link with only a plain epub:type="noteref" carries it in the OPS namespace when handle() runs', () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('')));
            service.attachToView(view);
            const chapter = buildHtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');
            const a = chapter.querySelector('a') as Element;

            tap(view, a, 'notes.xhtml#fn1');

            expect(findHandlerOf().typeAtHandle).toEqual(['noteref']);
            expect(a.getAttributeNS(OPS, 'type')).toBe('noteref');
        });

        it('the link keeps its plain attribute, and the chapter gains no node', () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('')));
            service.attachToView(view);
            const chapter = buildHtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');
            const a = chapter.querySelector('a') as Element;
            const nodesBefore = chapter.body.querySelectorAll('*').length;
            const childNodesBefore = a.parentNode?.childNodes.length;

            tap(view, a, 'notes.xhtml#fn1');

            expect(a.getAttribute('epub:type')).toBe('noteref');
            expect(chapter.body.querySelectorAll('*').length).toBe(nodesBefore);
            expect(a.parentNode?.childNodes.length).toBe(childNodesBefore);
        });

        it('the other links in the chapter are left as they are', () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('')));
            service.attachToView(view);
            const chapter = buildHtml(
                '<p>A<a id="one" epub:type="noteref" href="notes.xhtml#fn1">1</a>'
                + 'B<a id="two" epub:type="noteref" href="notes.xhtml#fn2">2</a></p>',
            );

            tap(view, chapter.getElementById('one') as Element, 'notes.xhtml#fn1');

            expect(chapter.getElementById('two')?.getAttributeNS(OPS, 'type')).toBeNull();
        });

        it('a link that already has the namespaced attribute is handed over unchanged', () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('')));
            service.attachToView(view);
            const chapter = buildXhtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');
            const a = chapter.querySelector('a') as Element;
            const attributesBefore = Array.from(a.attributes).map((attr) => `${attr.namespaceURI} ${attr.name}=${attr.value}`);

            tap(view, a, 'notes.xhtml#fn1');

            expect(findHandlerOf().typeAtHandle).toEqual(['noteref']);
            expect(Array.from(a.attributes).map((attr) => `${attr.namespaceURI} ${attr.name}=${attr.value}`))
                .toEqual(attributesBefore);
        });

        it('a link with no epub:type gains none', () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('')));
            service.attachToView(view);
            const chapter = buildHtml('<p>Text<sup><a href="notes.xhtml#fn1">1</a></sup>.</p>');
            const a = chapter.querySelector('a') as Element;

            tap(view, a, 'notes.xhtml#fn1');

            expect(findHandlerOf().typeAtHandle).toEqual([null]);
            expect(a.getAttribute('epub:type')).toBeNull();
            expect(a.attributes).toHaveLength(1);
        });
    });

    describe('footnoteContent: whether the note is still on the page', () => {
        it('a target marked as a footnote: sends text, href and isTargetOnPage false, and no type', async () => {
            const sent = await openNote(async () => buildXhtml(
                '<aside epub:type="footnote" id="fn1"><p>The note.</p></aside>',
            ));

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: false }]);
        });

        it('a target marked as a footnote in a fixed-layout book is on the page: no stylesheet hides it there', async () => {
            const sent = await openNote(async () => buildXhtml(
                '<aside epub:type="footnote" id="fn1"><p>The note.</p></aside>',
            ), true);

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: true }]);
        });

        it('a target marked as a footnote in a file foliate cannot resolve is judged by its marker', async () => {
            const sent = await openNote(async () => buildXhtml(
                '<aside epub:type="footnote" id="fn1"><p>The note.</p></aside>',
            ), true, () => null);

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: false }]);
        });

        it('a target marked with a plain epub:type="footnote", its section parsed as HTML: not on the page', async () => {
            const sent = await openNote(async () => buildHtml(
                '<aside epub:type="footnote" id="fn1"><p>The note.</p></aside>',
            ));

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: false }]);
        });

        it('a target marked only role="doc-footnote": not on the page', async () => {
            const sent = await openNote(async () => buildXhtml(
                '<aside role="doc-footnote" id="fn1"><p>The note.</p></aside>',
            ));

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: false }]);
        });

        it('a target whose ancestor is marked as a footnote: not on the page', async () => {
            const sent = await openNote(async () => buildXhtml(
                '<div epub:type="footnote"><section><p id="fn1">The note.</p></section></div>',
            ));

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: false }]);
        });

        it.each([
            ['endnote', '<ol><li epub:type="endnote" id="fn1"><p>The note.</p></li></ol>'],
            ['rearnote', '<ol><li epub:type="rearnote" id="fn1"><p>The note.</p></li></ol>'],
            ['doc-endnote', '<ol><li role="doc-endnote" id="fn1"><p>The note.</p></li></ol>'],
        ])('a target marked %s is on the page', async (_label, notes) => {
            const sent = await openNote(async () => buildXhtml(notes));

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: true }]);
        });

        it('a target with no marker is on the page', async () => {
            const sent = await openNote(async () => buildXhtml('<p id="fn1">The note.</p>'));

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: true }]);
        });

        it('a target in a container marked only epub:type="footnotes" is on the page', async () => {
            const sent = await openNote(async () => buildXhtml(
                '<section epub:type="footnotes"><p id="fn1">The note.</p></section>',
            ));

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: true }]);
        });

        it('a target that is itself <a epub:type="noteref footnote"> is on the page', async () => {
            const sent = await openNote(async () => buildXhtml(
                '<p>Back<a epub:type="noteref footnote" id="fn1" href="ch1.xhtml#r1">1</a></p>',
            ));

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: true }]);
        });

        it('the target is not in its section: treated as on the page', async () => {
            const sent = await openNote(async () => buildXhtml('<p id="other">Elsewhere.</p>'));

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: true }]);
        });

        it('the section fails to load, so it parses as the loader\'s blank page: treated as on the page', async () => {
            // FoliateBookEntryDataSource answers a refused section with this blank page
            // (gotcha #33, #34); the target is then not found.
            const sent = await openNote(async () => new DOMParser().parseFromString(
                '<html xmlns="http://www.w3.org/1999/xhtml"><head><title></title></head><body></body></html>',
                'application/xhtml+xml',
            ));

            expect(sent).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: true }]);
        });

        it('an href with no fragment names no target, and the section start it leads to is on the page', async () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('<aside epub:type="footnote"><p>Note.</p></aside>')));
            service.attachToView(view);
            const chapter = buildXhtml('<p>Text<a epub:type="noteref" href="notes.xhtml">1</a>.</p>');
            tap(view, chapter.querySelector('a') as Element, 'notes.xhtml');
            await flush();

            render('notes.xhtml', 'The note.');
            await flush();

            expect(listFootnoteContents()).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml', isTargetOnPage: true }]);
        });

        it('two notes rendered close together, the first one\'s lookup ending last: both are sent, each with its own href', async () => {
            const pending: Array<(doc: Document) => void> = [];
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(() => new Promise<Document>((resolve) => { pending.push(resolve); })));
            service.attachToView(view);
            const notes = buildXhtml(
                '<aside epub:type="footnote" id="fn1"><p>One.</p></aside><p id="fn2">Two.</p>',
            );

            render('notes.xhtml#fn1', 'One.');
            render('notes.xhtml#fn2', 'Two.');
            await flush();
            expect(pending).toHaveLength(2);
            pending[1](notes);
            await flush();
            pending[0](notes);
            await flush();

            expect(listFootnoteContents()).toEqual([
                { runs: buildPlainRuns('Two.'), href: 'notes.xhtml#fn2', isTargetOnPage: true },
                { runs: buildPlainRuns('One.'), href: 'notes.xhtml#fn1', isTargetOnPage: false },
            ]);
        });

        it('the rendered note has no text: footnoteContentFailed with its href, and no footnoteContent', async () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('<aside epub:type="footnote" id="fn1"></aside>')));
            service.attachToView(view);
            const chapter = buildXhtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');
            tap(view, chapter.querySelector('a') as Element, 'notes.xhtml#fn1');
            await flush();

            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            try {
                render('notes.xhtml#fn1', '   ');
                await flush();

                expect(listFootnoteContents()).toEqual([]);
                expect(listMessages('footnoteContentFailed')).toEqual([{ href: 'notes.xhtml#fn1' }]);
                // An empty note is the book's content, not a fault: nothing is reported.
                expect(error).not.toHaveBeenCalled();
                expect(warn).toHaveBeenCalledWith('[Footnote] render: empty text, not sending');
            } finally {
                error.mockRestore();
            }
        });

        it('the target lookup fails: footnoteContentFailed with its href, and the host gets the error\'s name only', async () => {
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            try {
                const sent = await openNote(async () => {
                    throw new TypeError('cannot parse "A Secret Title"');
                });

                expect(sent).toEqual([]);
                expect(listMessages('footnoteContentFailed')).toEqual([{ href: 'notes.xhtml#fn1' }]);
                const logged = JSON.stringify(error.mock.calls);
                expect(logged).toContain('TypeError');
                expect(logged).not.toContain('A Secret Title');
            } finally {
                error.mockRestore();
            }
        });

        describe('a fixed-layout spread holds a second page beside the note\'s', () => {
            /** Fires `render` for a temporary view holding two pages: a neighbour first, then the note's. */
            async function renderSpread(
                resolveNavigation: (href: string) => { index: number } | undefined,
            ): Promise<void> {
                const service = buildFootnoteService();
                service.attachToView(findViewOf(buildBookOf(async () => buildXhtml('<p id="fn1">x</p>')), true));
                const neighbour = buildHtml('<p>The neighbour page.</p>');
                const notes = buildHtml('<p>The note.</p>');
                fireRender('notes.xhtml#fn1', findTempViewOf(
                    () => [new FakeLoadedContent(neighbour, 4), new FakeLoadedContent(notes, 5)],
                    resolveNavigation,
                ));
                await flush();
            }

            it('reads the page the note is in, not the first of the spread', async () => {
                await renderSpread(() => ({ index: 5 }));

                expect(listFootnoteContents()).toEqual([
                    { runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: true },
                ]);
            });

            it('reads the first page when the note\'s section cannot be told', async () => {
                await renderSpread(() => undefined);

                expect(listFootnoteContents()).toEqual([
                    { runs: buildPlainRuns('The neighbour page.'), href: 'notes.xhtml#fn1', isTargetOnPage: true },
                ]);
            });
        });

        it('getContents() throws: footnoteContentFailed with its href, only the error\'s name is logged, and the temporary view is still removed', async () => {
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            try {
                const service = buildFootnoteService();
                service.attachToView(findViewOf(buildBookOf(async () => buildXhtml('<p id="fn1">x</p>'))));
                const tempView = findTempViewOf(() => { throw new RangeError('boom "A Secret Title"'); });
                fireRender('notes.xhtml#fn1', tempView);
                await flush();

                expect(listMessages('footnoteContentFailed')).toEqual([{ href: 'notes.xhtml#fn1' }]);
                expect(listFootnoteContents()).toEqual([]);
                expect(JSON.stringify(error.mock.calls)).not.toContain('A Secret Title');
                expect(tempView.isConnected).toBe(false);
                expect(error).toHaveBeenCalledWith('[Footnote] render failed: RangeError');
            } finally {
                error.mockRestore();
            }
        });

        it('a thrown value that is not an Error is logged by its type only', async () => {
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            try {
                const service = buildFootnoteService();
                service.attachToView(findViewOf(buildBookOf(async () => buildXhtml('<p id="fn1">x</p>'))));
                fireRender('notes.xhtml#fn1', findTempViewOf(() => { throw 'A Secret Title'; }));
                await flush();

                expect(listMessages('footnoteContentFailed')).toEqual([{ href: 'notes.xhtml#fn1' }]);
                expect(error).toHaveBeenCalledWith('[Footnote] render failed: string');
            } finally {
                error.mockRestore();
            }
        });

        it('a read note whose handling fails is logged on the device, and the temporary view is still removed', async () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            try {
                const service = buildFootnoteService();
                service.attachToView(findViewOf(buildBookOf(async () => buildXhtml('<p id="fn1">x</p>'))));
                const failure = new Error('handling failed');
                jest.spyOn(service, 'onNoteReadAsync').mockRejectedValue(failure);

                const tempView = render('notes.xhtml#fn1', 'The note.');
                await flush();

                expect(warn).toHaveBeenCalledWith('Handling a read note failed', failure);
                expect(tempView.isConnected).toBe(false);
            } finally {
                warn.mockRestore();
            }
        });

        it('a rendered note\'s temporary view is detached from the page once the render event has been handled', async () => {
            const service = buildFootnoteService();
            service.attachToView(findViewOf(buildBookOf(async () => buildXhtml('<p id="fn1">x</p>'))));

            const tempView = render('notes.xhtml#fn1', 'The note.');
            expect(tempView.isConnected).toBe(true);
            await flush();

            expect(tempView.isConnected).toBe(false);
        });

        it('a section that cannot parse a document of its own: treated as on the page', async () => {
            const service = buildFootnoteService();
            const book = buildBookOf(async () => buildXhtml(''));
            delete book.sections[0].createDocument;
            service.attachToView(findViewOf(book));

            render('notes.xhtml#fn1', 'The note.');
            await flush();

            expect(listFootnoteContents()).toEqual([{ runs: buildPlainRuns('The note.'), href: 'notes.xhtml#fn1', isTargetOnPage: true }]);
        });

    });

    /**
     * Fires foliate's `render` for `notes.xhtml#fn1` with a temporary view
     * holding [doc], the note foliate extracted; returns the runs of each
     * footnoteContent sent.
     */
    async function readRenderedRunsOf(doc: Document): Promise<FootnoteRunMessage[][]> {
        const service = buildFootnoteService();
        service.attachToView(findViewOf(buildBookOf(async () => buildXhtml('<p id="fn1">x</p>'))));
        fireRender('notes.xhtml#fn1', findTempViewOf(() => [new FakeLoadedContent(doc, 0)]));
        await flush();
        return listFootnoteContents().map((sent) => (sent as FootnoteContentMessage).runs);
    }

    describe('footnoteContent: the note\'s text as the page lays it out', () => {
        async function readRenderedText(bodyXhtml: string): Promise<string[]> {
            return (await readRenderedRunsOf(buildXhtml(bodyXhtml))).map(joinRunTexts);
        }

        it('the source\'s line breaks and indentation inside a paragraph read as single spaces', async () => {
            const text = await readRenderedText(
                '<p>This description draws on the cosmological theories of the early 20th\n'
                + '    century, particularly the steady-state model proposed by Hoyle, Bondi, and\n'
                + '    Gold in 1948, which suggested the universe has no beginning or end.</p>',
            );

            expect(text).toEqual([
                'This description draws on the cosmological theories of the early 20th '
                + 'century, particularly the steady-state model proposed by Hoyle, Bondi, and '
                + 'Gold in 1948, which suggested the universe has no beginning or end.',
            ]);
        });

        it('whitespace at a paragraph\'s ends is dropped, and runs across inline elements read as one space', async () => {
            const text = await readRenderedText('<p>\n\t  Lead <em> in </em>  tail \n</p>');

            expect(text).toEqual(['Lead in tail']);
        });

        it('an inline element holding only whitespace between two spaces adds none', async () => {
            const text = await readRenderedText('<p>a <span> </span> b</p>');

            expect(text).toEqual(['a b']);
        });

        it('two paragraphs stay two lines, without the whitespace between them', async () => {
            const text = await readRenderedText('\n  <p>One.</p>\n  <p>Two.</p>\n');

            expect(text).toEqual(['One.\nTwo.']);
        });

        it('list items and text around a nested block each start a line, none with a leading space', async () => {
            const text = await readRenderedText(
                '<ol><li>One.</li><li> Two.</li></ol><div>Intro<p>Para.</p>Tail</div>',
            );

            expect(text).toEqual(['One.\nTwo.\nIntro\nPara.\nTail']);
        });

        it('a <br> starts a line, with no space left at either side of it', async () => {
            const text = await readRenderedText('<p>Line one, <br/>\n   line two.</p>');

            expect(text).toEqual(['Line one,\nline two.']);
        });

        it('a <pre> keeps its spaces and line breaks as written', async () => {
            const text = await readRenderedText(
                '<p>See:</p><pre>  code\n    indented</pre>',
            );

            expect(text).toEqual(['See:\n  code\n    indented']);
        });

        it('white-space: pre-wrap keeps its spaces, and a space after them is not dropped', async () => {
            const text = await readRenderedText(
                '<p>x <span style="white-space: pre-wrap">  y  </span> z</p>',
            );

            expect(text).toEqual(['x   y   z']);
        });

        it('white-space: pre-line is not kept as written', async () => {
            const text = await readRenderedText('<p style="white-space: pre-line">a   b</p>');

            expect(text).toEqual(['a b']);
        });

        it('a note of only whitespace, preformatted whitespace included: footnoteContentFailed, no footnoteContent', async () => {
            const text = await readRenderedText('<p>  \n\t </p>\n<pre>   \n </pre>');

            expect(text).toEqual([]);
            expect(listMessages('footnoteContentFailed')).toEqual([{ href: 'notes.xhtml#fn1' }]);
            expect(warn).toHaveBeenCalledWith('[Footnote] render: empty text, not sending');
        });
    });

    describe('footnoteContent: the runs and the readings over them', () => {
        it.each<[string, string, Array<[string, string | null]>]>([
            ['ruby inside a sentence', '<p>これは<ruby>漢字<rt>かんじ</rt></ruby>です。</p>',
                [['これは', null], ['漢字', 'かんじ'], ['です。', null]]],
            ['two readings in one ruby', '<p><ruby>漢<rt>かん</rt>字<rt>じ</rt></ruby></p>',
                [['漢', 'かん'], ['字', 'じ']]],
            ['rp is dropped', '<p><ruby>漢字<rp>(</rp><rt>かんじ</rt><rp>)</rp></ruby></p>', [['漢字', 'かんじ']]],
            ['rtc is a reading', '<p><ruby>漢字<rtc>かんじ</rtc></ruby></p>', [['漢字', 'かんじ']]],
            ['rt inside rtc', '<p><ruby>漢字<rtc><rt>かんじ</rt></rtc></ruby></p>', [['漢字', 'かんじ']]],
            ['two bases, then two readings', '<p><ruby><rb>漢</rb><rb>字</rb><rt>かん</rt><rt>じ</rt></ruby></p>',
                [['漢字', 'かんじ']]],
            ['an empty rt ends its text with no reading',
                '<p><ruby>取<rt>と</rt>り<rt></rt>扱<rt>あつか</rt>い<rt></rt></ruby></p>',
                [['取', 'と'], ['り', null], ['扱', 'あつか'], ['い', null]]],
            ['an rt before its ruby\'s text is dropped', '<p><ruby><rt>かん</rt>漢</ruby></p>', [['漢', null]]],
            ['text before the ruby does not take its rt', '<p>前<ruby><rt>まえ</rt>後</ruby></p>', [['前', null], ['後', null]]],
            ['an earlier ruby does not take a later one\'s rt',
                '<p><ruby>漢<rt>かん</rt></ruby><ruby><rt>じ</rt></ruby></p>', [['漢', 'かん']]],
            ['an earlier block does not take the rt', '<p>前</p><p><ruby><rt>まえ</rt>後</ruby></p>',
                [['前', null], ['\n', null], ['後', null]]],
            ['a second rt after a space goes over the same text',
                '<p><ruby>漢字<rt>かんじ</rt> <rt>カンジ</rt></ruby></p>', [['漢字', 'かんじカンジ']]],
            ['blank text between base and rt, in the source', '<p><ruby>漢字 \n <rt>かんじ</rt></ruby></p>',
                [['漢字', 'かんじ']]],
            ['blank text between an rb and its rt', '<p><ruby><rb>漢字</rb> <rt>かんじ</rt></ruby></p>',
                [['漢字', 'かんじ']]],
            ['reading whitespace collapses and is trimmed', '<p><ruby>漢字<rt> \n かん \t\n じ </rt></ruby></p>',
                [['漢字', 'かん じ']]],
            ['a blank reading is none', '<p><ruby>漢字<rt> \n </rt></ruby></p>', [['漢字', null]]],
            ['a reading split over elements', '<p><ruby>漢字<rt>か<span>ん</span>じ</rt></ruby></p>',
                [['漢字', 'かんじ']]],
            ['spaces at a line\'s ends around a ruby', '<p> <ruby> 漢<rt>かん</rt> </ruby> </p>', [['漢', 'かん']]],
            ['two paragraphs', '<p>One.</p>\n<p>Two.</p>', [['One.', null], ['\n', null], ['Two.', null]]],
            ['a br', '<p>One.<br/>Two.</p>', [['One.', null], ['\n', null], ['Two.', null]]],
            ['a pre\'s line break', '<pre>One.\nTwo.</pre>', [['One.\nTwo.', null]]],
            ['a reading never starts a line', '<p>前</p><p><ruby>漢<rt>かん</rt></ruby></p>',
                [['前', null], ['\n', null], ['漢', 'かん']]],
            ['inline elements stay in one run', '<p>Lead <em>in</em> tail</p>', [['Lead in tail', null]]],
        ])('%s', async (_label, bodyXhtml, expected) => {
            const sent = await readRenderedRunsOf(buildXhtml(bodyXhtml));

            expect(sent).toEqual([buildRuns(...expected)]);
        });

        it('a section parsed as HTML carries the reading too', async () => {
            const sent = await readRenderedRunsOf(buildHtml('<p><ruby>漢字<rt>かんじ</rt></ruby></p>'));

            expect(sent).toEqual([buildRuns(['漢字', 'かんじ'])]);
        });

        it.each([
            ['around a ruby, inside and out', '<p>a <ruby> 漢<rt>かん</rt> </ruby> b</p>', 'a 漢 b'],
            ['between base and rt, with text after', '<p><ruby>漢 <rt>かん</rt></ruby> b</p>', '漢 b'],
        ])('whitespace %s collapses across runs, and no run is empty', async (_label, bodyXhtml, text) => {
            const [runs] = await readRenderedRunsOf(buildXhtml(bodyXhtml));

            expect(joinRunTexts(runs)).toBe(text);
            expect(runs.filter((run) => run.text === '')).toEqual([]);
            expect(runs.filter((run) => run.reading !== null).map((run) => [run.text.trim(), run.reading]))
                .toEqual([['漢', 'かん']]);
        });

        it('a <br> inside an rt does not break the line', async () => {
            const [runs] = await readRenderedRunsOf(buildXhtml('<p><ruby>漢字<rt>かん<br/>じ</rt></ruby>です</p>'));

            expect(joinRunTexts(runs)).toBe('漢字です');
        });

        it.each([
            ['only a reading', '<p><ruby><rt>かん</rt></ruby></p>'],
            ['a blank base under a reading', '<p><ruby> <rt>かん</rt></ruby></p>'],
        ])('a note with %s has no visible text: one footnoteContentFailed, no footnoteContent', async (_label, bodyXhtml) => {
            const sent = await readRenderedRunsOf(buildXhtml(bodyXhtml));

            expect(sent).toEqual([]);
            expect(listMessages('footnoteContentFailed')).toEqual([{ href: 'notes.xhtml#fn1' }]);
        });

        it('the log\'s textLength counts the text and line breaks, not the readings', async () => {
            await readRenderedRunsOf(buildXhtml('<p>これは<ruby>漢字<rt>かんじ</rt></ruby></p><p>a</p>'));

            expect(log).toHaveBeenCalledWith('[Footnote] render: href=notes.xhtml#fn1, textLength=7');
        });
    });

    describe('footnoteClick and the failures before content (the panel opens first)', () => {
        it('a link foliate takes as a footnote: footnoteClick with only the href, sent at once, before any render', () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('')));
            service.attachToView(view);
            const chapter = buildXhtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');

            tap(view, chapter.querySelector('a') as Element, 'notes.xhtml#fn1');

            expect(listMessages('footnoteClick')).toEqual([{ href: 'notes.xhtml#fn1' }]);
            expect(listFootnoteContents()).toEqual([]);
        });

        it('foliate\'s handling rejects: footnoteContentFailed with the href, and the log has no message text', async () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('')));
            service.attachToView(view);
            findHandlerOf().result = Promise.reject(new Error('cannot load "A Secret Title"'));
            const chapter = buildXhtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');

            tap(view, chapter.querySelector('a') as Element, 'notes.xhtml#fn1');
            await flush();

            expect(listMessages('footnoteClick')).toEqual([{ href: 'notes.xhtml#fn1' }]);
            expect(listMessages('footnoteContentFailed')).toEqual([{ href: 'notes.xhtml#fn1' }]);
            expect(JSON.stringify(warn.mock.calls)).not.toContain('A Secret Title');
            expect(warn).toHaveBeenCalledWith('[Footnote] handler error: Error');
        });

        it('foliate\'s handling rejects with a value that is not an Error: the log names its type only', async () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('')));
            service.attachToView(view);
            findHandlerOf().result = Promise.reject('A Secret Title');
            const chapter = buildXhtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');

            tap(view, chapter.querySelector('a') as Element, 'notes.xhtml#fn1');
            await flush();

            expect(listMessages('footnoteContentFailed')).toEqual([{ href: 'notes.xhtml#fn1' }]);
            expect(warn).toHaveBeenCalledWith('[Footnote] handler error: string');
        });

        it('a link foliate does not take as a footnote: no footnote message at all', async () => {
            const service = buildFootnoteService();
            const view = findViewOf(buildBookOf(async () => buildXhtml('')));
            service.attachToView(view);
            findHandlerOf().result = undefined;
            const chapter = buildXhtml('<p>See <a href="ch2.xhtml">chapter 2</a>.</p>');

            tap(view, chapter.querySelector('a') as Element, 'ch2.xhtml');
            await flush();

            expect(listMessages('footnoteClick')).toEqual([]);
            expect(listMessages('footnoteContent')).toEqual([]);
            expect(listMessages('footnoteContentFailed')).toEqual([]);
        });
    });

    describe('the book the handler is given', () => {
        /** Taps a note's number in a view whose book is [book]; returns the book `handle()` was given. */
        function tapNoteIn(book: FakeNotesBook): any {
            const service = buildFootnoteService();
            const view = findViewOf(book);
            service.attachToView(view);
            const chapter = buildXhtml('<p>Text<a epub:type="noteref" href="notes.xhtml#fn1">1</a>.</p>');
            tap(view, chapter.querySelector('a') as Element, 'notes.xhtml#fn1');
            return findHandlerOf().booksAtHandle[0];
        }

        it('is the view\'s own book for a reflowed one', () => {
            const book = buildBookOf(async () => buildXhtml('<p id="fn1">x</p>'));

            expect(tapNoteIn(book)).toBe(book);
        });

        it('is the same book opened a page at a time for a fixed-layout one: the note\'s view loads one section', () => {
            const book = buildBookOf(async () => buildXhtml('<p id="fn1">x</p>'));
            Object.assign(book, { rendition: { layout: 'pre-paginated', spread: 'both' } });

            const given = tapNoteIn(book);

            expect(given.rendition).toEqual({ layout: 'pre-paginated', spread: 'none' });
            expect(given.sections).toBe(book.sections);
        });
    });

    describe('the temporary view foliate renders a note in', () => {
        /** Fires foliate's `before-render` with [detail]. */
        function fireBeforeRender(detail: unknown): void {
            findHandlerOf().dispatchEvent(new CustomEvent('before-render', { detail }));
        }

        it('the temporary view is hidden and put in the page, and the log says so', () => {
            const service = buildFootnoteService();
            service.attachToView(findViewOf(buildBookOf(async () => buildXhtml(''))));
            const tempView = document.createElement('div');

            fireBeforeRender({ view: tempView });

            expect(tempView.style.display).toBe('none');
            expect(tempView.parentNode).toBe(document.body);
            expect(log).toHaveBeenCalledWith('[Footnote] before-render: appended temp view to DOM');
            tempView.remove();
        });

        it('attaching a second view does not make a rendered note arrive twice', async () => {
            const service = buildFootnoteService();
            service.attachToView(findViewOf(buildBookOf(async () => buildXhtml('<p id="fn1">The note.</p>'))));
            service.attachToView(findViewOf(buildBookOf(async () => buildXhtml('<p id="fn1">The note.</p>'))));

            render('notes.xhtml#fn1', 'The note.');
            await flush();

            expect(listFootnoteContents()).toHaveLength(1);
        });
    });

    describe('device log', () => {
        it('a tapped link logs its href, its tag and whether it is marked as a noteref', async () => {
            await openNote(async () => buildXhtml('<p id="fn1">The note.</p>'));

            expect(log).toHaveBeenCalledWith('[Footnote] link: href=notes.xhtml#fn1, noteref=true');
        });

        it('a rendered note logs its href and the length of its text', async () => {
            await openNote(async () => buildXhtml('<p id="fn1">The note.</p>'));

            expect(log).toHaveBeenCalledWith('[Footnote] render: href=notes.xhtml#fn1, textLength=9');
        });
    });
});
