import { FoliateMutexEntity } from '@src/core/foliate/domain/entities/FoliateMutexEntity';
import type { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FoliateVoicePageDataSource } from '@src/core/foliate/data/data_sources/FoliateVoicePageDataSource';
import { FakeLoadedContent } from './FakeLoadedContent';
import type { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';

/** Where the reader is: a section and a page in it. */
export class PagedBookPlace {
    constructor(readonly section: number, readonly page: number) {}
}

/** The stretch `[start, end)` of [node]'s raw text that sits on one page. */
class PagedBookSegment {
    constructor(readonly node: Node, readonly start: number, readonly end: number) {}
}

/** A segment, and the page it sits on. */
class PagedBookSegmentOnPage {
    constructor(readonly page: number, readonly segment: PagedBookSegment) {}
}

/** The book of the view: its spine sections, named by file. */
class PagedBookViewBook {
    readonly sections: PagedBookSection[];

    constructor(count: number) {
        this.sections = Array.from({ length: count }, (_, i) => new PagedBookSection(`OEBPS/ch${i + 1}.xhtml`));
    }
}

/** A spine section as foliate lists it. */
class PagedBookSection {
    constructor(readonly id: string) {}
}

/** The paginator: the section in view, and a `goTo` that lands where its target points. */
class PagedBookRenderer {
    readonly goTo = jest.fn(async (target: unknown) => { this._book.land(target); });

    constructor(private readonly _book: PagedBookFake) {}

    getContents(): FakeLoadedContent[] {
        return [new FakeLoadedContent(this._book.docs[this._book.place.section], this._book.place.section)];
    }
}

/** The view of a paged book. [resolveCFI] is given by a test that follows a CFI. */
class PagedBookView {
    readonly book: PagedBookViewBook;

    readonly renderer: PagedBookRenderer;

    readonly addEventListener = jest.fn((type: string, listener: () => void) => {
        if (type === 'relocate') {
            this._book.listenForRelayout(listener);
        }
    });

    resolveCFI?: (cfi: string) => unknown;

    constructor(private readonly _book: PagedBookFake) {
        this.book = new PagedBookViewBook(_book.docs.length);
        this.renderer = new PagedBookRenderer(_book);
    }
}

/** The bridge over a paged book: every page move goes through the book's queue, a voice's through the bridge's own follower. */
export class PagedBookReaderRepository {
    readonly view: PagedBookView;

    isRectOnCurrentPage?: (rect: unknown) => boolean;

    followVoiceAsync(move: FoliateVoiceMoveEntity): Promise<boolean> {
        return this._follower.followAsync(move);
    }

    private readonly _follower = new FoliateVoicePageDataSource(this as never);

    constructor(private readonly _book: PagedBookFake) {
        this.view = new PagedBookView(_book);
    }

    get isViewSettled(): boolean {
        return this._follower.isSettled;
    }

    get isPageMoving(): boolean {
        return this._book.isMoving;
    }

    stopFollowingVoice(voice: object): void {
        this._follower.stop(voice);
    }

    findActiveDocument(index: number): Document | null {
        return this.view.renderer.getContents().find((content) => content.index === index)?.doc ?? null;
    }

    isNodeOnCurrentPage(node: Node): boolean {
        return this._book.isOnShownPage(node);
    }

    getAllLoadedContents(): FakeLoadedContent[] {
        return this._book.listLoadedContents();
    }

    turnPageForwardAsync(): Promise<void> {
        return this._book.moveAsync(() => this._book.forward());
    }

    turnPageRightAsync(): Promise<void> {
        return this._book.turnPageAsReaderAsync();
    }

    goToSectionAsync(target: unknown): Promise<void> {
        return this._book.moveAsync(() => this.view.renderer.goTo(target));
    }
}

/** A page break inside one text node: the text after it opens the next page. */
const PAGE_BREAK = '\f';

/**
 * A book laid out on pages, standing in for the bridge and foliate's view
 * where a test needs to know which page the reader sees. Each section is a
 * document; each page lists the stretches of text that sit on it.
 *
 * It measures the way the bridge does, from the page in view: which nodes are
 * on it, where on it a node's text starts, and where a node crosses on to the
 * pages after it. The sections either side of the one in view are preloaded,
 * and `isNodeOnCurrentPage` measures their nodes against the same page window
 * as foliate does: a node of a neighbouring section on the same page number
 * counts as on the page.
 *
 * Every page move — the reader's own turn, the turn reading on asks for, and
 * a `goTo` — goes through one FIFO queue, as the bridge's page moves do. A
 * test may hold a move with {@link holdNextMove} to make two moves overlap.
 */
export class PagedBookFake {
    readonly docs: Array<Document>;

    /** Section index to its pages, each page the stretches of text on it. */
    private readonly _layout: Array<Array<Array<PagedBookSegment>>>;

    private readonly _pageMoves = new FoliateMutexEntity();

    private _held: Promise<void> | null = null;

    private readonly _relocateListeners: Array<() => void> = [];

    place: PagedBookPlace = new PagedBookPlace(0, 0);

    /** Every place a page move landed on, in order. */
    readonly landings: Array<PagedBookPlace> = [];

    /**
     * [sections] gives, per section, each page's paragraphs as `[id, text]`.
     * A paragraph id that recurs on the next page continues there as a
     * `<span>` inside the same paragraph. A paragraph text holding `\f` is
     * one text node that runs on over a page break at each `\f`: the text
     * after it opens the next page, ahead of that page's own paragraphs.
     */
    constructor(sections: Array<Array<Array<[string, string]>>>) {
        this.docs = [];
        this._layout = [];
        for (const pages of sections) {
            const doc = document.implementation.createHTMLDocument('section');
            const layout: Array<Array<PagedBookSegment>> = pages.map(() => []);
            pages.forEach((page, pageIndex) => {
                for (const [id, text] of page) {
                    const parts = text.split(PAGE_BREAK);
                    const node = PagedBookFake._appendText(doc, id, parts.join(''));
                    let start = 0;
                    parts.forEach((part, partIndex) => {
                        layout[pageIndex + partIndex].push(new PagedBookSegment(node, start, start + part.length));
                        start += part.length;
                    });
                }
            });
            for (const page of layout) {
                page.sort((a, b) => PagedBookFake._compareDocumentOrder(a.node, b.node));
            }
            this.docs.push(doc);
            this._layout.push(layout);
        }
    }

    /** The text node of [text] in section [section], `\f`s left out. */
    buildTextNode(text: string, section: number = 0): Node {
        const wanted = text.split(PAGE_BREAK).join('');
        for (const page of this._layout[section]) {
            const found = page.find((segment) => segment.node.textContent === wanted);
            if (found !== undefined) {
                return found.node;
            }
        }
        throw new Error(`no text "${text}" in section ${section}`);
    }

    /**
     * The next page move waits until the returned function is called: a turn
     * still on its way when another one is asked for.
     */
    holdNextMove(): () => void {
        let release: () => void = () => {};
        this._held = new Promise<void>((resolve) => { release = resolve; });
        return release;
    }

    /** The reader's own turn to the next page, through the page-move queue. */
    async turnPageAsReaderAsync(): Promise<void> {
        await this.moveAsync(() => this.forward());
    }

    /** The reader's own jump (the contents, a link) to [place]. */
    async jumpAsReaderAsync(place: PagedBookPlace): Promise<void> {
        await this.moveAsync(() => { this.place = new PagedBookPlace(place.section, place.page); });
    }

    /**
     * Section [section] is laid out again from a new document, as a far jump
     * or iOS's srcdoc reload (gotcha 17) does: the same DOM, new nodes.
     */
    reloadSection(section: number): void {
        const doc = this.docs[section].cloneNode(true) as Document;
        function findMovedNode(node: Node): Node {
            return PagedBookFake._findNodeAtPath(doc, PagedBookFake._buildPathOf(node));
        }
        this.docs[section] = doc;
        this._layout[section] = this._layout[section].map(
            (page) => page.map((segment) => ({ ...segment, node: findMovedNode(segment.node) })),
        );
    }

    /** The view lays the book out again, as after the screen turned, and reports where it is. */
    relayout(): void {
        for (const listener of this._relocateListeners.splice(0)) {
            listener();
        }
    }

    /** The bridge / foliate view surface the services under test read. */
    buildApi(): PagedBookReaderRepository {
        return new PagedBookReaderRepository(this);
    }

    /** Whether a page move is under way. */
    get isMoving(): boolean {
        return this._pageMoves.isLocked;
    }

    /** Takes [listener], which runs at the next relayout. */
    listenForRelayout(listener: () => void): void {
        this._relocateListeners.push(listener);
    }

    async moveAsync(move: () => unknown): Promise<void> {
        await this._pageMoves.lockAsync();
        try {
            const held = this._held;
            this._held = null;
            if (held !== null) {
                await held;
            }
            await move();
            this.landings.push(new PagedBookPlace(this.place.section, this.place.page));
        } finally {
            this._pageMoves.release();
        }
    }

    forward(): void {
        const pages = this._layout[this.place.section];
        if (this.place.page + 1 < pages.length) {
            this.place = new PagedBookPlace(this.place.section, this.place.page + 1);
        } else if (this.place.section + 1 < this._layout.length) {
            this.place = new PagedBookPlace(this.place.section + 1, 0);
        }
    }

    /**
     * Lands where [target] points: `{index, anchor}` as foliate's `goTo`
     * takes it, the anchor giving an element, a range or a node of that
     * section's document. The page is the one the anchored character sits
     * on; with no anchor, the section's first page.
     */
    land(target: unknown): void {
        const { index, anchor } = target as FoliateGoToTargetEntity;
        const section = typeof index === 'number' ? index : this.place.section;
        const at = typeof anchor === 'function' ? anchor(this.docs[section]) : anchor;
        this.place = new PagedBookPlace(section, Math.max(this._findPageOfAnchor(section, at), 0));
    }

    /** The page of section [section] holding [at]; -1 when none does. */
    private _findPageOfAnchor(section: number, at: unknown): number {
        const pages = this._layout[section];
        if (at instanceof Range) {
            const node = at.startContainer;
            const offset = at.startOffset;
            let found = -1;
            pages.forEach((page, pageIndex) => {
                if (page.some((segment) => segment.node === node && segment.start <= offset)) {
                    found = pageIndex;
                }
            });
            return found;
        }
        const node = PagedBookFake._findFirstTextOf(at);
        return node === null
            ? -1
            : pages.findIndex((page) => page.some((segment) => segment.node === node));
    }

    /** The loaded sections: the one in view, then its preloaded neighbours. */
    listLoadedContents(): FakeLoadedContent[] {
        const { section } = this.place;
        return [section, section - 1, section + 1]
            .filter((index) => index >= 0 && index < this.docs.length)
            .map((index) => new FakeLoadedContent(this.docs[index], index));
    }

    /** The pages [node]'s text sits on, in order; none when its section is not loaded. */
    private _listSegmentsOf(node: Node): PagedBookSegmentOnPage[] {
        const section = this.listLoadedContents()
            .find(({ doc }) => doc === node.ownerDocument)?.index;
        if (section === undefined) {
            return [];
        }
        const found: PagedBookSegmentOnPage[] = [];
        this._layout[section].forEach((page, pageIndex) => {
            for (const segment of page) {
                if (segment.node === node || node.contains(segment.node)) {
                    found.push(new PagedBookSegmentOnPage(pageIndex, segment));
                }
            }
        });
        return found;
    }

    isOnShownPage(node: Node): boolean {
        return this._listSegmentsOf(node).some(({ page }) => page === this.place.page);
    }

    private static _appendText(doc: Document, id: string, text: string): Node {
        const paragraph = doc.getElementById(id);
        if (paragraph === null) {
            const created = doc.createElement('p');
            created.id = id;
            created.textContent = text;
            doc.body.appendChild(created);
            return created.firstChild as Node;
        }
        const rest = doc.createElement('span');
        rest.textContent = text;
        paragraph.appendChild(rest);
        return rest.firstChild as Node;
    }

    private static _compareDocumentOrder(a: Node, b: Node): number {
        if (a === b) {
            return 0;
        }
        return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    }

    private static _buildPathOf(node: Node): Array<number> {
        const path: Array<number> = [];
        for (let at = node; at.parentNode !== null; at = at.parentNode) {
            path.unshift(Array.prototype.indexOf.call(at.parentNode.childNodes, at));
        }
        return path;
    }

    private static _findNodeAtPath(doc: Document, path: Array<number>): Node {
        return path.reduce<Node>((at, position) => at.childNodes[position], doc);
    }

    private static _findFirstTextOf(at: unknown): Node | null {
        if (at instanceof Range) {
            return PagedBookFake._findFirstTextOf(at.startContainer);
        }
        if (!(at instanceof Node)) {
            return null;
        }
        if (at.nodeType === Node.TEXT_NODE) {
            return at;
        }
        const walker = at.ownerDocument!.createTreeWalker(at, NodeFilter.SHOW_TEXT);
        return walker.nextNode();
    }
}
