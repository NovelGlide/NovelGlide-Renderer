import { FakeBookSection } from './FakeBookSection';
import { findChildRealmWindow, SectionWindowProxyHandler } from './ChildRealm';
import { FakeLoadedContent } from './FakeLoadedContent';
import type { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';

/** One section of a book: its pages at 16 px in one column, and `'no'` when it is out of the reading order, else null. */
export class FoliateSectionLayout {
    constructor(readonly pages: number, readonly linear: 'no' | null = null) {}
}

/**
 * How a book lays out: its sections in spine order, its writing mode, and the
 * page direction its package document declares, null for none. Without one
 * given, it declares the direction that fits its writing mode.
 */
export class FoliateBookLayout {
    constructor(
        readonly sections: ReadonlyArray<FoliateSectionLayout>,
        readonly isVerticalRl: boolean,
        readonly dir: PageDirectionName | null = isVerticalRl ? 'rtl' : 'ltr',
    ) {}
}

/** The font size the base page counts of a {@link FoliateSectionLayout} are laid out at. */
const BASE_FONT_PX = 16;

/** The file name the package lists section [index] under. */
export function buildSectionIdOf(index: number): string {
    return `OEBPS/ch${index}.xhtml`;
}

/** The CFI foliate reports for page [page] of section [index]. */
export function buildCfiOf(index: number, page: number): string {
    return `epubcfi(/6/${(index + 1) * 2}!/4/${page * 2})`;
}

/** [layout] with [count] sections of [pages] pages each, all in the reading order. */
export function buildUniformLayout(count: number, pages: number, isVerticalRl: boolean = false): FoliateBookLayout {
    return new FoliateBookLayout(Array.from({ length: count }, () => new FoliateSectionLayout(pages)), isVerticalRl);
}

/** Where an href inside the book leads: the section, and how to find the element it names in the section's document. */
class FakeHrefTarget {
    constructor(readonly index: number, readonly anchor: (doc: Document) => Element | number | null) {}
}

/** Which way a book turns its pages. */
type PageDirectionName = 'ltr' | 'rtl';

/**
 * A foliate `EPUB` as a view opens it: the sections, and how an href inside
 * the book resolves. Each preload slot opens one of its own over the same
 * [layout], as `FoliateBookEntryDataSource.openBookAsync` builds one per view.
 */
export class FoliateBookFake {
    readonly sections: FakeBookSection[];

    readonly toc: Array<unknown> = [];

    readonly dir: PageDirectionName | null;

    constructor(readonly layout: FoliateBookLayout) {
        this.sections = layout.sections.map((section, index) => new FakeBookSection(
            buildSectionIdOf(index),
            section.linear ?? undefined,
            jest.fn(async () => {
                const doc = document.implementation.createHTMLDocument('');
                appendPages(doc, layout, index);
                return doc;
            }),
        ));
        this.dir = layout.dir;
    }

    /** `ch<i>.xhtml#<id>` as foliate resolves it: the section, and the element named. */
    resolveHref(href: string): FakeHrefTarget | null {
        const match = /(?:^|\/)ch(\d+)\.xhtml(?:#(.+))?$/.exec(href);
        if (match === null) {
            return null;
        }
        const index = Number(match[1]);
        if (index >= this.sections.length) {
            return null;
        }
        const id = match[2];
        return new FakeHrefTarget(index, (doc: Document) => (id === undefined ? 0 : doc.getElementById(id)));
    }
}

/**
 * The overrides of the window a section document reports as its `defaultView`:
 * its own `frameElement` and, in a vertical-rl book, its own computed style
 * (see {@link SectionWindowProxyHandler}). A section document has no frame of
 * its own, so every one is made in the shared child window ({@link findChildRealmWindow}).
 */
function buildSectionWindowOverrides(frame: HTMLElement, layout: FoliateBookLayout): Record<string, unknown> {
    const overrides: Record<string, unknown> = { frameElement: frame };
    if (layout.isVerticalRl) {
        overrides.getComputedStyle = () => ({
            writingMode: 'vertical-rl', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none',
            getPropertyValue: () => '',
        });
    }
    return overrides;
}

/** Adds section [index]'s text to [doc]: one paragraph `p<k>` per page `k`. */
function appendPages(doc: Document, layout: FoliateBookLayout, index: number): void {
    for (let page = 1; page <= layout.sections[index].pages; page++) {
        const paragraph = doc.createElement('p');
        paragraph.id = `p${page}`;
        paragraph.setAttribute('data-page', String(page));
        paragraph.textContent = `Section ${index}, page ${page}.`;
        doc.body.appendChild(paragraph);
    }
}

/**
 * Section [index]'s document, standing in for the one in [frame], built anew
 * on every load as foliate builds a new iframe document: one paragraph `p<k>`
 * per page `k`, its text `Section <index>, page <k>.`. A vertical-rl book's
 * documents report `writing-mode: vertical-rl` from their window's computed
 * style.
 */
function findSectionDocumentOf(frame: HTMLElement, layout: FoliateBookLayout, index: number): Document {
    const childWindow = findChildRealmWindow();
    const doc = childWindow.document.implementation.createHTMLDocument('');
    // jsdom's Range measures nothing; the child window's measures as the test made this window's.
    for (const name of ['getBoundingClientRect', 'getClientRects'] as const) {
        if (Range.prototype[name] === undefined) {
            Reflect.deleteProperty(childWindow.Range.prototype, name);
        } else {
            Object.assign(childWindow.Range.prototype, { [name]: Range.prototype[name] });
        }
    }
    Object.defineProperty(doc, 'defaultView', {
        configurable: true,
        value: new Proxy(childWindow, new SectionWindowProxyHandler(buildSectionWindowOverrides(frame, layout))),
    });
    appendPages(doc, layout, index);
    return doc;
}

/**
 * The element an anchor of a section document points into. The document's
 * nodes come from its frame's window, so they are told apart by their own
 * kind, not by `instanceof` this window's classes.
 */
function findElementOf(anchor: unknown): Element | null {
    if (typeof anchor !== 'object' || anchor === null) {
        return null;
    }
    const node = 'startContainer' in anchor ? (anchor as Range).startContainer : anchor as Node;
    return node.nodeType === Node.ELEMENT_NODE ? node as Element : node.parentElement;
}

/**
 * foliate's paginator as `FoliateReaderRepositoryImpl` and `FoliatePreloadDataSource` drive it: one
 * section laid out at a time, on pages counted as foliate counts them (page 1
 * is the first page of text). It lands where an anchor points, a fraction
 * `f` landing on page `round(f × (pages − 1)) + 1`; it fires `load` on its
 * view when it lays out a section from a new document, and `relocate` every
 * time it lands. A larger font or a single column lays a section out on more
 * pages, and goes back to the fraction of the last move, or keeps the page
 * number a place in the text was on, as foliate goes back to its anchor.
 *
 * Like foliate's, it has no inner view until its first section is laid out
 * (`paginator.js` `#view` is unset until `#display` reaches
 * `#createView`), and `destroy()` dereferences that inner view unguarded
 * and then nulls it: before the first section is laid out — still loading,
 * or failed to load — and on a second call, it throws the `TypeError`
 * foliate throws.
 */
export class FoliatePaginatorFake extends EventTarget {
    /** The sections laid out from a new document, in order: a reload is a second entry. */
    readonly loads: Array<number> = [];

    readonly goTo = jest.fn((target: unknown) => this._goToAsync(target));

    readonly scrollToAnchor = jest.fn(async (anchor: unknown) => {
        await this._holdAsync();
        if (typeof anchor === 'object' && this._isEveryPlaceHidden) {
            this._lastFraction = null;
            return;
        }
        this._scrollTo(anchor);
    });

    readonly next = jest.fn(() => this._turnAsync(1));

    readonly prev = jest.fn(() => this._turnAsync(-1));

    readonly render = jest.fn(() => this._relayOut());

    readonly setStyles = jest.fn((css: string) => {
        const fontPx = /font-size:\s*(\d+)px/.exec(css);
        if (fontPx !== null && Number(fontPx[1]) !== this._fontPx) {
            this._fontPx = Number(fontPx[1]);
            this._relayOut();
        }
    });

    private readonly _attributes = new Map<string, string>();

    readonly getAttribute = jest.fn((name: string): string | null => this._attributes.get(name) ?? null);

    readonly setAttribute = jest.fn((name: string, value: string) => {
        this._attributes.set(name, value);
        if (name === 'max-column-count') {
            this._columns = Number(value);
        }
    });

    readonly removeAttribute = jest.fn();

    readonly toggleAttribute = jest.fn();

    readonly destroy = jest.fn(() => {
        if (this._innerView === undefined || this._innerView === null) {
            throw new TypeError(
                `Cannot read properties of ${String(this._innerView)} (reading 'destroy')`,
            );
        }
        this._innerView = null;
    });

    /** No shadow DOM: geometry reads in the bridge take their not-laid-out branches. */
    readonly shadowRoot = null;

    size = 0;

    /** Where the view stands on the screen; a view out of viewport stands elsewhere. */
    readonly getBoundingClientRect = jest.fn(() => new DOMRect());

    readonly atStart = false;

    /** The side of the container a page is measured along: its height in a vertical-rl book. */
    get sideProp(): string {
        return this._layout.isVerticalRl ? 'height' : 'width';
    }

    /** The section laid out; null before the first one. */
    index: number | null = null;

    private _doc: Document | null = null;

    /** Stands for the frame [_doc] lives in, inside the view, as foliate's inner view holds it. */
    private _frame: HTMLElement | null = null;

    private _page = 1;

    private _fontPx = BASE_FONT_PX;

    private _columns = 1;

    private _held: Promise<void> | null = null;

    private _isEveryPlaceHidden = false;

    /** What the last move went to, foliate's `#anchor`: null for a place in a document. */
    private _lastFraction: number | null = 0;

    /**
     * A section on its way in, and the blank document it is reported with
     * until it is laid out: foliate's `#display` takes the new index at once,
     * so `getContents()` names it before its document is there.
     */
    private _loading: FakeLoadedContent | null = null;

    /**
     * Stands for foliate's inner view: unset until the first section is laid
     * out, null once destroyed.
     */
    private _innerView: object | null | undefined = undefined;

    constructor(
        private readonly _view: FoliateViewFake,
        private readonly _layout: FoliateBookLayout,
    ) {
        super();
    }

    get page(): number {
        return this._page;
    }

    /** The scroll offset, counted in pages: a page here has no size. */
    get start(): number {
        return this._page;
    }

    /**
     * The browser scrolls to [page] by itself, as it does for the Tab key:
     * foliate reports no move, and the page's only word of it is the event.
     */
    scrollByBrowser(page: number): void {
        this._page = page;
        this.dispatchEvent(new Event('scroll'));
    }

    /** foliate's own: the page most in view, reported as a new landing. */
    readonly snap = jest.fn(() => {
        this._lastFraction = null;
        this._relocate();
    });

    /** foliate's page count: the pages of text and a blank page either side. */
    get pages(): number {
        return this.index === null ? 0 : this.textPages + 2;
    }

    /** The pages of text the section in view is laid out on. */
    get textPages(): number {
        if (this.index === null) {
            return 0;
        }
        const base = this._layout.sections[this.index].pages;
        return Math.ceil((base * this._readLaidOutFontPx()) / BASE_FONT_PX / this._columns);
    }

    /**
     * The font size the section is laid out in: the `--reader-font-size` on
     * its document's root when the reader wrote one there, else the pixel font
     * size of the stylesheet last set. foliate lays a section out again when
     * its content changes size, so the size is read at every count.
     */
    private _readLaidOutFontPx(): number {
        const rootFontSize = this._doc?.documentElement.style.getPropertyValue('--reader-font-size') ?? '';
        const rootFontPxMatch = /^(\d+)px$/.exec(rootFontSize.trim());
        return rootFontPxMatch === null ? this._fontPx : Number(rootFontPxMatch[1]);
    }

    getContents(): FakeLoadedContent[] {
        if (this._loading !== null) {
            return [this._loading];
        }
        return this.index === null || this._doc === null ? [] : [new FakeLoadedContent(this._doc, this.index)];
    }

    /**
     * The next navigation — a `goTo`, a turn or a scroll — stays on its way
     * until the returned function is called; called with [failure], the
     * navigation rejects with it, laying nothing out.
     */
    holdNextMove(): (failure?: Error) => void {
        let land: () => void = () => undefined;
        let fail: (reason: Error) => void = () => undefined;
        this._held = new Promise<void>((resolve, reject) => {
            land = resolve;
            fail = reject;
        });
        return (failure?: Error) => (failure === undefined ? land() : fail(failure));
    }

    /**
     * From now on, the section hides every place an anchor function finds, so
     * it has no rects. Like foliate, the paginator then doesn't scroll: a
     * section it just laid out stays where the anchor of the last move puts
     * it, and the one in view stays where it was. The range of the page in
     * view has no rects either, as on a page that holds only a picture.
     */
    hideEveryPlace(): void {
        this._isEveryPlaceHidden = true;
    }

    private async _holdAsync(): Promise<void> {
        const held = this._held;
        this._held = null;
        if (held !== null) {
            await held;
        }
    }

    private async _goToAsync(target: unknown): Promise<void> {
        const held = this._holdAsync();
        const { index, anchor } = (await target) as FoliateGoToTargetEntity;
        if (!(index >= 0 && index < this._layout.sections.length)) {
            await held;
            return;
        }
        if (index === this.index) {
            await held;
        } else {
            this._loading = new FakeLoadedContent(document.implementation.createHTMLDocument(''), index);
            try {
                await held;
                // A section loads from its file before it is laid out.
                await Promise.resolve();
            } finally {
                this._loading = null;
            }
            // foliate lays a new section out in a new frame, dropping the old.
            this._frame?.remove();
            this._frame = document.createElement('div');
            this._view.appendChild(this._frame);
            const doc = findSectionDocumentOf(this._frame, this._layout, index);
            this.index = index;
            this._doc = doc;
            // After a move to a place in a document that is gone, the section
            // stands on the blank page before the first one.
            this._page = this._lastFraction === null ? 0 : this._findPageOf(this._lastFraction);
            this.loads.push(index);
            this._innerView ??= {};
            this._view.dispatchEvent(new CustomEvent('load', { detail: { doc, index } }));
        }
        if (typeof anchor !== 'function' || !this._isEveryPlaceHidden) {
            this._scrollTo(typeof anchor === 'function' ? anchor(this._doc) : anchor);
        }
    }

    private async _turnAsync(dir: 1 | -1): Promise<void> {
        await this._holdAsync();
        if (this.index === null) {
            return;
        }
        const page = this._page + dir;
        if (page >= 1 && page <= this.textPages) {
            this._page = page;
            this._lastFraction = null;
            this._relocate();
            return;
        }
        const adjacent = this._findAdjacentLinearIndex(dir);
        if (adjacent !== null) {
            await this._goToAsync({ index: adjacent, anchor: dir === -1 ? () => 1 : () => 0 });
        }
    }

    private _findAdjacentLinearIndex(dir: 1 | -1): number | null {
        const { sections } = this._layout;
        for (let i = this.index! + dir; i >= 0 && i < sections.length; i += dir) {
            if (sections[i].linear !== 'no') {
                return i;
            }
        }
        return null;
    }

    private _scrollTo(anchor: unknown): void {
        this._lastFraction = typeof (anchor ?? 0) === 'number' ? (anchor ?? 0) as number : null;
        this._page = this._findPageOf(anchor ?? 0);
        this._relocate();
    }

    private _findPageOf(anchor: unknown): number {
        if (typeof anchor === 'number') {
            return Math.round(anchor * (this.textPages - 1)) + 1;
        }
        const page = Number(findElementOf(anchor)?.closest('[data-page]')?.getAttribute('data-page'));
        return Number.isInteger(page) && page > 0 ? Math.min(page, this.textPages) : 1;
    }

    private _relayOut(): void {
        if (this.index === null) {
            return;
        }
        // foliate goes back to its `#anchor`: a fraction of the section, or a
        // place in the text, which stands on the page it was on here.
        this._page = this._lastFraction === null
            ? Math.min(this._page, this.textPages)
            : this._findPageOf(this._lastFraction);
        this._relocate();
    }

    /** The text of the page in view; null on a page that holds no paragraph of its own. */
    private _buildRangeInView(): Range | null {
        const paragraph = this._doc!.getElementById(`p${this._page}`);
        if (paragraph === null) {
            return null;
        }
        const range = this._doc!.createRange();
        range.selectNodeContents(paragraph);
        // jsdom has no `Range.getClientRects`.
        return Object.assign(range, {
            getClientRects: () => (this._isEveryPlaceHidden ? [] : [new DOMRect(0, 0, 1, 1)]),
        });
    }

    private _relocate(): void {
        const index = this.index!;
        const total = this._layout.sections.length;
        const detail = {
            cfi: buildCfiOf(index, this._page),
            fraction: (index + (this._page - 1) / this.textPages) / total,
            section: { current: index, total },
            tocItem: { href: buildSectionIdOf(index) },
            range: this._buildRangeInView(),
        };
        this._view.lastLocation = detail;
        this._view.dispatchEvent(new CustomEvent('relocate', { detail }));
    }
}

/**
 * A `<foliate-view>` standing in for foliate's: a real element, so slots and
 * listeners work on it, whose `open` gives it a {@link FoliatePaginatorFake}
 * as its renderer. Navigation resolves `ch<i>.xhtml#<id>` hrefs and section
 * indices. Build one with
 * {@link createFoliateViewFake}.
 */
export class FoliateViewFake extends HTMLElement {
    // foliate-js `View.isFixedLayout` is false until a pre-paginated book opens.
    isFixedLayout = false;
    book: FoliateBookFake | null = null;
    renderer: FoliatePaginatorFake | null = null;
    lastLocation: unknown = null;
    readonly mediaOverlay = null;

    readonly open = jest.fn(async (book: FoliateBookFake) => {
        this.book = book;
        this.renderer = new FoliatePaginatorFake(this, book.layout);
    });

    readonly close = jest.fn(() => {
        this.renderer?.destroy();
    });

    readonly resolveNavigation = jest.fn((target: unknown) => {
        if (typeof target === 'number') {
            return { index: target };
        }
        return typeof target === 'string' ? this.book!.resolveHref(target) : null;
    });

    readonly goTo = jest.fn(async (target: unknown) => {
        const resolved = this.resolveNavigation(target);
        await this.renderer!.goTo(resolved);
        return resolved;
    });

    readonly goToFraction = jest.fn();

    // foliate-js `View.getCFI` with no range: the section's own CFI.
    readonly getCFI = jest.fn((index: number) => `epubcfi(/6/${(index + 1) * 2})`);

    // The book's TOC is empty: foliate places no entry at any section.
    readonly getProgressOf = jest.fn(() => ({ tocItem: null, pageItem: null }));

    readonly init = jest.fn(async () => {
        await this.goTo(this.book!.sections.findIndex((s) => s.linear !== 'no'));
    });

    readonly next = jest.fn(() => this.renderer!.next());

    readonly prev = jest.fn(() => this.renderer!.prev());

    /**
     * The reader taps the in-text link [a] to [href], as foliate's view
     * handles it: a cancelable `link` event, and a `goTo(href)` of its own
     * when no listener prevented it.
     */
    async clickLink(a: Element, href: string): Promise<void> {
        const notPrevented = this.dispatchEvent(
            new CustomEvent('link', { detail: { a, href }, cancelable: true }),
        );
        await Promise.resolve();
        if (notPrevented) {
            await this.goTo(href);
        }
    }
}

customElements.define('fake-paged-foliate-view', FoliateViewFake);

/** A new {@link FoliateViewFake}, no book opened in it. */
export function createFoliateViewFake(): FoliateViewFake {
    return document.createElement('fake-paged-foliate-view') as FoliateViewFake;
}

/**
 * The first section [view] lays out after its next `open` stays loading
 * until the returned function is called — with [failure], it fails to load.
 * Call it only once the view has been opened.
 */
export function holdFirstLoad(view: FoliateViewFake): (failure?: Error) => void {
    const open = view.open.getMockImplementation()!;
    let release: ((failure?: Error) => void) | null = null;
    view.open.mockImplementationOnce(async (book: FoliateBookFake) => {
        await open(book);
        release = view.renderer!.holdNextMove();
    });
    return (failure?: Error) => {
        if (release === null) {
            throw new Error('the view was not opened');
        }
        release(failure);
    };
}

/**
 * [view]'s next `open` stays on its way, its book not opened yet, until the
 * returned function is called.
 */
export function holdOpen(view: FoliateViewFake): () => void {
    const open = view.open.getMockImplementation()!;
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    view.open.mockImplementationOnce(async (book: FoliateBookFake) => {
        await held;
        await open(book);
    });
    return release;
}
