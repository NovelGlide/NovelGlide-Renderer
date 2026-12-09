import { FakeBookSection } from './FakeBookSection';
import { FakeFoliateViewElement } from './FakeFoliateViewElement';
import { FakeLoadedContent } from './FakeLoadedContent';
import { FakeOverlayer } from './FakeOverlayer';

/** Which way a book turns its pages. */
export enum PageDirectionEnum {
    Ltr = 'ltr',
    Rtl = 'rtl',
}

/** How the reader asks a fixed-layout book to be grouped: pairs, or a page at a time. */
export enum SpreadGroupingEnum {
    Both = 'both',
    None = 'none',
}

/** The side of a spread a page sits on. */
export enum SpreadSideEnum {
    Left = 'left',
    Right = 'right',
    Center = 'center',
}

/** What the book's own markup says about where a spine item sits in a spread; `null` when it says nothing. */
export enum PageSpreadPlacementEnum {
    Left = 'left',
    Right = 'right',
    Center = 'center',
}

/** A spine item of a fixed-layout book: its id (its position as a string) and where its markup puts it in a spread. */
export class FixedLayoutSectionFake extends FakeBookSection {
    constructor(id: string, readonly pageSpread: PageSpreadPlacementEnum | null = null) {
        super(id);
    }
}

/** The pages a spread holds, by the section each side shows. */
export class FixedLayoutSpreadFake {
    left?: FixedLayoutSectionFake;

    right?: FixedLayoutSectionFake;

    center?: FixedLayoutSectionFake;
}

/** The `rendition` a fixed-layout book carries; the reader sets `spread` before a view opens it. */
export class FixedLayoutRenditionFake {
    constructor(public spread: SpreadGroupingEnum) {}

    readonly layout = 'pre-paginated';
}

/** A fixed-layout book as a view opens it, one new book per view as the entry loader builds one. */
export class FixedLayoutBookFake {
    readonly toc: unknown[] = [];

    readonly rendition = new FixedLayoutRenditionFake(SpreadGroupingEnum.None);

    constructor(readonly sections: FixedLayoutSectionFake[], readonly dir: PageDirectionEnum) {}
}

/** Where a section sits in the spreads, as `getSpreadOf` answers. */
export class FixedLayoutPlaceFake {
    constructor(readonly index: number, readonly side: SpreadSideEnum) {}
}

/** The `detail` of a `relocate` the renderer reports. */
export class FixedLayoutRelocationFake {
    readonly section: { current: number; total: number };

    readonly tocItem: { href: string };

    constructor(readonly index: number, readonly cfi: string, readonly fraction: number, total: number) {
        this.section = { current: index, total };
        this.tocItem = { href: String(index) };
    }
}

/** The CFI the stand-in reports for the first page of section [index]. */
export function buildFixedLayoutCfi(index: number): string {
    return `epubcfi(/6/${(index + 1) * 2}!/4/2)`;
}

/**
 * A document of a section: blank unless [FixedLayoutRendererFake.createDocument]
 * gives it one.
 */
function buildBlankDocument(): Document {
    return document.implementation.createHTMLDocument('');
}

/**
 * foliate's `FixedLayout`, as far as the reader reads it: spreads built the way
 * foliate's `open()` builds them (so a book with two `page-spread-center` in a
 * row leaves the first of them in no spread), `index` that follows the side the
 * spread was reached on, `goToSpread`, `goTo`, `next`, `prev`, `getSpreadOf` and
 * `getContents`. It is the element `foliate-fxl`, so a patch written on the
 * prototype of that element reaches it. It has no `page`, `pages`, `render` or
 * `setStyles` of a paginator's worth.
 */
export class FixedLayoutRendererFake extends HTMLElement {
    rtl = false;

    book: FixedLayoutBookFake | null = null;

    readonly setStyles = jest.fn();

    /** Gives section [index] its document when its page is shown; every renderer, a slot's included, asks this one. */
    static documentFactory: (index: number) => Document = buildBlankDocument;

    private _view: FixedLayoutViewFake | null = null;

    private _spreads: FixedLayoutSpreadFake[] = [];

    private _spreadIndex = -1;

    private _side: SpreadSideEnum = SpreadSideEnum.Left;

    private _frames: FakeLoadedContent[] = [];

    /** Has the renderer report to [view] and show [book]'s spreads, as `View.open` does. */
    attach(view: FixedLayoutViewFake, book: FixedLayoutBookFake): void {
        this._view = view;
        this.book = book;
        this.rtl = book.dir === PageDirectionEnum.Rtl;
        this._spreads = book.rendition.spread === SpreadGroupingEnum.None
            ? book.sections.map((section) => Object.assign(new FixedLayoutSpreadFake(), { center: section }))
            : this._groupIntoPairs(book.sections);
    }

    /** The section on screen: the spread's centre page, else the page on the side it was reached on. */
    get index(): number {
        const spread = this._spreads[this._spreadIndex];
        const section = spread?.center ?? (this._side === SpreadSideEnum.Left
            ? spread?.left ?? spread?.right : spread?.right ?? spread?.left);
        return this.book!.sections.indexOf(section as FixedLayoutSectionFake);
    }

    /** The side of the spread the renderer stands on. */
    get side(): SpreadSideEnum {
        return this._side;
    }

    /** Where [section] sits; `undefined` for a section no spread holds. */
    getSpreadOf(section: FixedLayoutSectionFake): FixedLayoutPlaceFake | undefined {
        for (let index = 0; index < this._spreads.length; index++) {
            const { left, right, center } = this._spreads[index];
            if (left === section) {
                return new FixedLayoutPlaceFake(index, SpreadSideEnum.Left);
            }
            if (right === section) {
                return new FixedLayoutPlaceFake(index, SpreadSideEnum.Right);
            }
            if (center === section) {
                return new FixedLayoutPlaceFake(index, SpreadSideEnum.Center);
            }
        }
        return undefined;
    }

    getContents(): FakeLoadedContent[] {
        return this._frames;
    }

    /** Shows spread [index], reached on [side], and reports where the reader is. */
    async goToSpread(index: number, side: SpreadSideEnum, reason: string = 'navigation'): Promise<void> {
        if (index < 0 || index > this._spreads.length - 1) {
            return;
        }
        if (index === this._spreadIndex) {
            this._side = side;
            return;
        }
        this._spreadIndex = index;
        await Promise.resolve();
        const spread = this._spreads[index];
        const shown = spread.center === undefined
            ? [spread.left, spread.right].filter((section): section is FixedLayoutSectionFake => section !== undefined)
            : [spread.center];
        this._side = spread.center === undefined ? this._chooseSide(spread, side) : SpreadSideEnum.Center;
        this._frames = shown.map((section) => {
            const sectionIndex = this.book!.sections.indexOf(section);
            return new FakeLoadedContent(FixedLayoutRendererFake.documentFactory(sectionIndex), sectionIndex, new FakeOverlayer());
        });
        this._frames.forEach((frame) => this._view!.dispatchEvent(new CustomEvent('load', {
            detail: { doc: frame.doc, index: frame.index },
        })));
        this._report(reason);
    }

    /** Puts the reader on [side] of the spread now shown, without showing another. */
    standOn(side: SpreadSideEnum): void {
        this._side = side;
        this._report('page');
    }

    async goTo(target: PromiseLike<{ index: number }> | { index: number }): Promise<void> {
        const { index: sectionIndex } = await target;
        const section = this.book!.sections[sectionIndex];
        if (section === undefined) {
            return;
        }
        // foliate destructures what `getSpreadOf` gives: a section in no spread throws here.
        const { index, side } = this.getSpreadOf(section) as FixedLayoutPlaceFake;
        await this.goToSpread(index, side);
    }

    async next(): Promise<void> {
        await this.goToSpread(this._spreadIndex + 1, this.rtl ? SpreadSideEnum.Right : SpreadSideEnum.Left, 'page');
    }

    async prev(): Promise<void> {
        await this.goToSpread(this._spreadIndex - 1, this.rtl ? SpreadSideEnum.Left : SpreadSideEnum.Right, 'page');
    }

    private _chooseSide(spread: FixedLayoutSpreadFake, side: SpreadSideEnum): SpreadSideEnum {
        if (spread.left === undefined) {
            return SpreadSideEnum.Right;
        }
        return spread.right === undefined ? SpreadSideEnum.Left : side;
    }

    private _report(reason: string): void {
        const index = this.index;
        const detail = Object.assign(
            new FixedLayoutRelocationFake(index, buildFixedLayoutCfi(index), 0, this.book!.sections.length),
            { reason },
        );
        this._view!.lastLocation = detail;
        this._view!.dispatchEvent(new CustomEvent('relocate', { detail }));
    }

    /** foliate's `open()` for `rendition.spread` other than `none`, line for line. */
    private _groupIntoPairs(sections: FixedLayoutSectionFake[]): FixedLayoutSpreadFake[] {
        const isRtl = this.rtl;
        const spreads: FixedLayoutSpreadFake[] = [new FixedLayoutSpreadFake()];
        sections.forEach((section, i) => {
            const last = spreads[spreads.length - 1];
            const newSpread = (): FixedLayoutSpreadFake => {
                const spread = new FixedLayoutSpreadFake();
                spreads.push(spread);
                return spread;
            };
            const { pageSpread } = section;
            if (pageSpread === PageSpreadPlacementEnum.Center) {
                const spread = last.left || last.right ? newSpread() : last;
                spread.center = section;
            } else if (pageSpread === PageSpreadPlacementEnum.Left) {
                const spread = last.center || last.left || (!isRtl && i) ? newSpread() : last;
                spread.left = section;
            } else if (pageSpread === PageSpreadPlacementEnum.Right) {
                const spread = last.center || last.right || (isRtl && i) ? newSpread() : last;
                spread.right = section;
            } else if (!isRtl) {
                if (last.center || last.right) {
                    newSpread().left = section;
                } else if (last.left || !i) {
                    last.right = section;
                } else {
                    last.left = section;
                }
            } else if (last.center || last.left) {
                newSpread().right = section;
            } else if (last.right || !i) {
                last.left = section;
            } else {
                last.right = section;
            }
        });
        return spreads;
    }
}

if (customElements.get('foliate-fxl') === undefined) {
    customElements.define('foliate-fxl', FixedLayoutRendererFake);
}

/**
 * A `<foliate-view>` standing in for foliate's, once it has opened a
 * fixed-layout book: its renderer is a {@link FixedLayoutRendererFake}, its
 * `goLeft` and `goRight` turn as foliate's view does (left is the next page of
 * a right-to-left book), and the `load` and `relocate` events reach it as the
 * `View` relays them.
 */
export class FixedLayoutViewFake extends FakeFoliateViewElement {
    constructor() {
        super();
        this.isFixedLayout = true;
    }

    /** The renderer [open] made, kept with its own type. */
    private _layout: FixedLayoutRendererFake | null = null;

    readonly open = jest.fn(async (book: FixedLayoutBookFake) => {
        this.book = book as never;
        const renderer = document.createElement('foliate-fxl') as FixedLayoutRendererFake;
        renderer.attach(this, book);
        this._layout = renderer;
        this.renderer = renderer as never;
    });

    readonly resolveNavigation = jest.fn((target: unknown) => (
        typeof target === 'number' ? { index: target } : null
    ));

    readonly goTo = jest.fn(async (target: unknown) => {
        const resolved = this.resolveNavigation(target) as { index: number };
        await this.findLayout().goTo(resolved);
        return resolved;
    });

    readonly goLeft = jest.fn(() => (this.findLayout().rtl ? this.findLayout().next() : this.findLayout().prev()));

    readonly goRight = jest.fn(() => (this.findLayout().rtl ? this.findLayout().prev() : this.findLayout().next()));

    /** The renderer, which exists once a book is opened. */
    findLayout(): FixedLayoutRendererFake {
        if (this._layout === null) {
            throw new Error('the fixed-layout view has no renderer before a book is opened');
        }
        return this._layout;
    }
}

const FIXED_LAYOUT_VIEW_TAG = 'fake-fixed-layout-view';

if (customElements.get(FIXED_LAYOUT_VIEW_TAG) === undefined) {
    customElements.define(FIXED_LAYOUT_VIEW_TAG, FixedLayoutViewFake);
}

/** A new {@link FixedLayoutViewFake}, made with [createElement] (the real one, not a test's spy). */
export function createFixedLayoutViewFake(createElement: (tag: string) => HTMLElement): FixedLayoutViewFake {
    return createElement(FIXED_LAYOUT_VIEW_TAG) as FixedLayoutViewFake;
}

/** A book of [count] plain spine items, named by their position, grouped as [grouping] says. */
export function buildFixedLayoutBook(
    count: number,
    dir: PageDirectionEnum,
    grouping: SpreadGroupingEnum,
    placements: Array<PageSpreadPlacementEnum | null> = [],
): FixedLayoutBookFake {
    const sections = Array.from({ length: count }, (_, index) => (
        new FixedLayoutSectionFake(String(index), placements[index] ?? null)
    ));
    const book = new FixedLayoutBookFake(sections, dir);
    book.rendition.spread = grouping;
    return book;
}
