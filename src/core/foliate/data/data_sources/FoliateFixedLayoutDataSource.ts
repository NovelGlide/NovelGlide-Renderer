import type { FixedLayout } from '@foliate/fixed-layout.js';
import type { Paginator } from '@foliate/paginator.js';

import { FoliateFixedLayoutPlaceEntity } from '../../domain/entities/FoliateFixedLayoutPlaceEntity';
import { FoliateFixedLayoutShapeEnum } from '../../domain/entities/FoliateFixedLayoutShapeEnum';
import type { FoliateBook, FoliateTocItem } from '../../types/FoliateBook';

/**
 * foliate's paginator `max-inline-size` default, which `hasRoomForSpread`
 * reads while Flutter has not set one.
 */
const DEFAULT_MAX_INLINE_SIZE_PX = 720;

/** The fewest columns a request must ask for to want pages side by side. */
const PAIR_COLUMN_COUNT = 2;

/** What `FixedLayout.getSpreadOf` calls the side of a page that stands on its own. */
const CENTER_SIDE = 'center';

/**
 * How far a page's `svg` may be from its `viewBox`'s shape, as a share of the
 * shape, before it counts as drawn at the wrong size: rounding of a box to
 * device pixels is far below it, a width taken from the wrong side is not. A
 * power of two (a little under 1%), so a box exactly at the limit is exact in
 * floating point.
 */
const SVG_RATIO_TOLERANCE = 1 / 128;

/** What a page's `svg` says its `width` and `height` are when it asks for all of the page. */
const FULL_SIZE = '100%';

/**
 * foliate's `FixedLayout` and the book it shows (gotcha #43): what it reads
 * of a pre-paginated book, what it is told to group its pages by, and what it
 * answers of its spreads and frames.
 *
 * - **Shape.** The reader, not the book, decides whether the pages show one
 *   at a time or in pairs, as it does a reflowed book's column count: a pair
 *   when the reader asked for two columns (`setSpreadMode`) and the container
 *   has room for two, by the same width test the paginator makes, whatever
 *   the book's own `spread` says and whatever the screen's shape (the book's
 *   `landscape` and `auto` would show one page on a tall screen however wide
 *   it is). The decision reaches foliate through the book's
 *   `rendition.spread`, the one thing `FixedLayout.open` builds its spreads
 *   from.
 * - **Spreads.** `FixedLayout` answers for one section at a time
 *   (`getSpreadOf`) and says nothing more: no page count, no chapter, no sense
 *   of the book's ends. A spread is named by its key, the smallest index of
 *   the sections it holds: the section on its first page, whichever side that
 *   page is on. Spreads are built from the sections in spine order, so one
 *   holds at most two sections and they are next to each other; this never
 *   relies on a spread's own position. A section can be in no spread:
 *   foliate's `open()` lets a `page-spread-center` item replace the one
 *   before it when that one stands alone, and the one replaced is shown by
 *   none. Such a section is a hole, which every answer steps over.
 * - **Chapters.** A reflowed chapter has pages of its own, laid out from its
 *   text; a fixed-layout book is a run of pages, so its chapters are the runs
 *   its table of contents marks, the same ones foliate's TOC progress names
 *   for a section (a section no entry points at belongs to the entry before
 *   it).
 * - **Frames.** `FixedLayout` draws a page at its own size and shrinks or
 *   grows the `iframe` with a CSS `transform` to fit the screen, so what the
 *   document reports in its own pixels (a pointer's `clientX`, a range's
 *   rects) is the frame's scale times a screen pixel. The paginator's frame is
 *   never scaled: its scale is 1.
 * - **Bare images.** A spine item whose media type is `image/jpeg`,
 *   `image/png` … is a document the browser writes, with its own `<meta
 *   name="viewport" content="width=device-width, …">` (Chromium does;
 *   WebKit's has not been checked on a device). `FixedLayout` sizes a page
 *   from that meta and only without one from the `img`'s natural size;
 *   `device-width` is no number, and the page is drawn as a small, cropped
 *   strip. An image document has no author's markup, so the meta is the
 *   browser's and is taken out.
 * - **A page that is one `svg`.** A page of `writing-mode: vertical-rl` with
 *   an `svg` of `width="100%" height="100%"` directly in its `body` (the usual
 *   shape of a Japanese fixed-layout book) gives the `svg` a width of
 *   `100%` of a `body` whose width is `auto`: a percentage of nothing, so
 *   the `svg` takes its width from its height and its `viewBox`'s shape.
 *   WebKit before iOS 16.4 (measured on 16.0) takes the shape the wrong way
 *   round, a 1000 x 1500 `viewBox` drawn 2250 x 1500, which a vertical
 *   document overflows to the left, showing only the right of the page. The
 *   size is put right once the frame is laid out. Once a page is laid out
 *   `getComputedStyle` answers in used pixels (`2250px`, never `100%` or
 *   `auto`), so what the author asked for is read from the `svg`'s own
 *   `width` and `height` (an inline style or the attributes), and a
 *   `100%` that resolved against the page is told by the `svg` not being
 *   wider than the page. A size a stylesheet gives it is not seen.
 */
export class FoliateFixedLayoutDataSource {
    /**
     * Whether [book] is a fixed-layout one, by the test foliate's `View.open`
     * makes to pick `FixedLayout`.
     */
    isFixedLayoutBook(book: FoliateBook): boolean {
        return book.rendition?.layout === 'pre-paginated';
    }

    /**
     * Whether a container [containerWidth] wide has room for two pages: wider
     * than one column's limit, as the paginator's `ceil(width / max-inline-size)`
     * reads. [maxInlineSize] is null until Flutter has set one.
     */
    hasRoomForSpread(containerWidth: number, maxInlineSize: number | null): boolean {
        return Math.ceil(containerWidth / (maxInlineSize ?? DEFAULT_MAX_INLINE_SIZE_PX))
            >= PAIR_COLUMN_COUNT;
    }

    /**
     * The shape the reader's request and the container's width call for.
     * [requestedColumnCount] is what `setMaxColumnCount` last set, null before
     * Flutter has set one: a single page, as Flutter's default is.
     */
    decideShape(
        requestedColumnCount: number | null,
        containerWidth: number,
        maxInlineSize: number | null,
    ): FoliateFixedLayoutShapeEnum {
        const isPairRequested = (requestedColumnCount ?? 1) >= PAIR_COLUMN_COUNT;
        return isPairRequested && this.hasRoomForSpread(containerWidth, maxInlineSize)
            ? FoliateFixedLayoutShapeEnum.Paired
            : FoliateFixedLayoutShapeEnum.Single;
    }

    /**
     * Gives [book] [shape] as its spread value, for the `FixedLayout` that
     * opens it to build its spreads from. A book that is not fixed-layout is
     * left as it is: a paginator reads no `spread`.
     */
    applyShape(book: FoliateBook, shape: FoliateFixedLayoutShapeEnum): void {
        if (!this.isFixedLayoutBook(book)) {
            return;
        }
        book.rendition = { ...book.rendition, spread: shape };
    }

    /**
     * [book] as a view opens it to show one section on its own: every page a
     * spread of its own, whatever the shape the reader's view was opened with.
     * A note's temporary view loads the note's page only, so a spread there
     * would load its neighbour too, and a `load` for each. The book is the
     * same one (it is not copied: foliate keeps private state on it), seen
     * through a view that gives `rendition` another spread. A reflowed book
     * is returned as it is.
     */
    showAlone<TBook extends FoliateBook>(book: TBook): TBook {
        if (!this.isFixedLayoutBook(book)) {
            return book;
        }
        return new Proxy(book, {
            get(target: TBook, key: string | symbol): unknown {
                if (key === 'rendition') {
                    return { ...target.rendition, spread: FoliateFixedLayoutShapeEnum.Single };
                }
                // A getter reads its private state, and a method too, through the book itself.
                const value: unknown = Reflect.get(target, key, target);
                return typeof value === 'function' ? value.bind(target) : value;
            },
        });
    }

    /**
     * The key of the spread that holds section [sectionIndex]; null when no
     * spread does, or [renderer] is not a fixed-layout one.
     */
    findSpreadKey(
        renderer: Paginator | FixedLayout,
        book: FoliateBook,
        sectionIndex: number,
    ): number | null {
        if (!this._isFixedLayoutRenderer(renderer)) {
            return null;
        }
        const spreadIndex = this._findSpreadIndex(renderer, book, sectionIndex);
        if (spreadIndex === null) {
            return null;
        }
        const before = this._findSpreadIndex(renderer, book, sectionIndex - 1);
        return before === spreadIndex ? sectionIndex - 1 : sectionIndex;
    }

    /**
     * The key of the spread before ([dir] is -1) or after (1) the one that
     * holds section [sectionIndex]; null when there is none, when the book
     * ends there, or when no spread holds [sectionIndex].
     */
    findNeighbourSpreadKey(
        renderer: Paginator | FixedLayout,
        book: FoliateBook,
        sectionIndex: number,
        dir: 1 | -1,
    ): number | null {
        const key = this.findSpreadKey(renderer, book, sectionIndex);
        if (key === null || !this._isFixedLayoutRenderer(renderer)) {
            return null;
        }
        const start = dir === 1 ? this._findLastSectionOfSpread(renderer, book, key) : key;
        for (let index = start + dir; book.sections[index] !== undefined; index += dir) {
            if (this._findSpreadIndex(renderer, book, index) !== null) {
                // The first section met past the spread; its key is its own
                // (going back it may be the second of its spread).
                return this.findSpreadKey(renderer, book, index);
            }
        }
        return null;
    }

    /**
     * The place of [renderer]'s spread in [book]; null when [renderer] is not
     * a fixed-layout one. [chapterStarts] is the index of each chapter's first
     * section, ascending; none makes the whole book one chapter. Only valid
     * once a spread has been shown: `FixedLayout.index` reads a spread that
     * does not exist before.
     */
    findPlace(
        renderer: Paginator | FixedLayout,
        book: FoliateBook,
        chapterStarts: number[],
    ): FoliateFixedLayoutPlaceEntity | null {
        if (!this._isFixedLayoutRenderer(renderer)) {
            return null;
        }
        const { sections } = book;
        const sectionIndex = renderer.index;
        const here = renderer.getSpreadOf(sections[sectionIndex]);
        const spreadIndex = here?.index ?? 0;
        const bookLastSpreadIndex = this._findSpreadIndexOrFirst(
            renderer,
            book,
            sections.length - 1,
        );
        const firstSpreadIndex = this._findSpreadIndexOrFirst(
            renderer,
            book,
            this._findChapterFirstSection(chapterStarts, sectionIndex),
        );
        const lastSpreadIndex = this._findSpreadIndexOrFirst(
            renderer,
            book,
            this._findChapterLastSection(chapterStarts, sectionIndex, sections.length),
        );

        const isPair = here !== undefined && here.side !== CENTER_SIDE;
        const spreadKey = this.findSpreadKey(renderer, book, sectionIndex);
        // A section no spread holds is a page of its own.
        const pageSectionIndexes = spreadKey === null
            ? [sectionIndex]
            : this._listSpreadSections(renderer, book, spreadKey);
        return new FoliateFixedLayoutPlaceEntity(
            sectionIndex,
            spreadIndex === 0,
            spreadIndex === bookLastSpreadIndex,
            isPair ? 2 : 1,
            spreadIndex - firstSpreadIndex + 1,
            lastSpreadIndex - firstSpreadIndex + 1,
            (spreadIndex + 1) / (bookLastSpreadIndex + 1),
            pageSectionIndexes,
        );
    }

    /**
     * The index of the first section of each chapter [book]'s table of
     * contents names, ascending and with no repeat. An entry that links
     * nowhere or to a file the spine lacks names none; a book with no table
     * of contents has no chapter start, which makes the whole book one chapter.
     */
    async findChapterStartsAsync(book: FoliateBook): Promise<number[]> {
        if (!book.toc) {
            return [];
        }
        const sectionIds = book.sections.map((section) => section.id);
        const items = this._listTocItems(book.toc);
        const indexes = await Promise.all(
            items.map((item) => this._findTocSectionIndexAsync(book, sectionIds, item)),
        );
        const starts = new Set(indexes.filter((index) => index >= 0));
        return Array.from(starts).sort((a, b) => a - b);
    }

    /**
     * The scale of the frame [doc] is in: its box on screen over its own
     * layout size. 1 for a document in no frame, and for a frame with no size
     * to compare, as one not laid out yet.
     */
    readFrameScale(doc: Document): number {
        const frame = doc.defaultView?.frameElement;
        if (!frame || frame.clientWidth === 0) {
            return 1;
        }
        return frame.getBoundingClientRect().width / frame.clientWidth;
    }

    /**
     * Takes the browser's `viewport` meta out of [doc] when [doc] is a bare
     * image; other documents are left alone. Called in the `load` event,
     * which `FixedLayout` dispatches before it reads the page's size.
     */
    removeImageViewport(doc: Document): void {
        if (!doc.contentType.startsWith('image/')) {
            return;
        }
        doc.querySelectorAll('meta[name="viewport"]').forEach((meta) => meta.remove());
    }

    /**
     * Puts right the width of a page's full-size `svg` whenever [doc]'s frame
     * is sized: foliate's `FixedLayout` sets the frame's `style` once the page
     * is loaded and shown, so that is when the page has a layout to read. A
     * document in no frame is left alone. Called in the `load` event.
     */
    watchFullPageSvg(doc: Document): void {
        const frame = doc.defaultView?.frameElement;
        if (!frame) {
            return;
        }
        new MutationObserver(this._fitFullPageSvgs.bind(this, doc)).observe(frame, {
            attributes: true,
            attributeFilter: ['style'],
        });
    }

    /**
     * Gives each `svg` that fills a vertical page the width its `viewBox` and
     * its height call for, when the engine drew it in another shape. Only an
     * `svg` directly in the `body` that asks for `100%` by `100%` is a page-size
     * one; any other size, or an `svg` in another element, is the author's.
     * Writing mode is the one computed value read here: a keyword, it is the
     * same before and after the layout.
     */
    private _fitFullPageSvgs(doc: Document): void {
        const view = doc.defaultView;
        if (!view || !doc.body) {
            return;
        }
        if (!view.getComputedStyle(doc.body).writingMode.startsWith('vertical')) {
            return;
        }
        doc.querySelectorAll<SVGSVGElement>('body > svg')
            .forEach((svg) => this._fitFullPageSvg(view, svg));
    }

    /**
     * [svg] at its `viewBox`'s shape, taking its height as given. It is left
     * as it is when it asks for another size, or is no wider than the page (a
     * `100%` that resolved against the page is never wider than it), or is
     * already in its `viewBox`'s shape, so an engine that is right is not
     * touched.
     */
    private _fitFullPageSvg(view: Window, svg: SVGSVGElement): void {
        const ratio = this._readViewBoxRatio(svg);
        const isFullSize = this._readAskedSize(svg, 'width') === FULL_SIZE
            && this._readAskedSize(svg, 'height') === FULL_SIZE;
        if (!isFullSize || ratio === null) {
            return;
        }
        const box = svg.getBoundingClientRect();
        const isOnPage = box.width <= view.innerWidth;
        const isInShape = Math.abs(box.width / box.height - ratio) <= ratio * SVG_RATIO_TOLERANCE;
        if (isOnPage || box.height === 0 || isInShape) {
            return;
        }
        svg.style.setProperty('width', `${box.height * ratio}px`, 'important');
    }

    /** What [svg] asks its [name] to be: its inline style, else its attribute; null for neither. */
    private _readAskedSize(svg: SVGSVGElement, name: string): string | null {
        return svg.style.getPropertyValue(name) || svg.getAttribute(name);
    }

    /**
     * The width of [svg]'s `viewBox` over its height; null with no `viewBox`,
     * one of not four numbers, or a ratio that is not above zero. A height of
     * zero gives an infinite ratio: the distance to it and its share of it are
     * both infinite, so `_fitFullPageSvg` takes the page as right and leaves it.
     */
    private _readViewBoxRatio(svg: Element): number | null {
        const numbers = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
        if (numbers?.length !== 4) {
            return null;
        }
        const ratio = numbers[2] / numbers[3];
        return ratio > 0 ? ratio : null;
    }

    /** The first section of the chapter holding [sectionIndex]: the last start at or before it. */
    private _findChapterFirstSection(chapterStarts: number[], sectionIndex: number): number {
        return chapterStarts.filter((start) => start <= sectionIndex).pop() ?? 0;
    }

    /** The last section of the chapter holding [sectionIndex]: the one before the next start. */
    private _findChapterLastSection(
        chapterStarts: number[],
        sectionIndex: number,
        sectionCount: number,
    ): number {
        return (chapterStarts.find((start) => start > sectionIndex) ?? sectionCount) - 1;
    }

    /** The spread [section] is in, or the first when it is in none. */
    private _findSpreadIndexOrFirst(
        renderer: FixedLayout,
        book: FoliateBook,
        section: number,
    ): number {
        return this._findSpreadIndex(renderer, book, section) ?? 0;
    }

    /** The last section of the spread keyed [key]: [key], or the next when it shares the spread. */
    private _findLastSectionOfSpread(
        renderer: FixedLayout,
        book: FoliateBook,
        key: number,
    ): number {
        const isPairedAfter = this._findSpreadIndex(renderer, book, key + 1)
            === this._findSpreadIndex(renderer, book, key);
        return isPairedAfter ? key + 1 : key;
    }

    /**
     * The sections of the spread keyed [key], in reading order: [key], and
     * the next when it shares the spread.
     */
    private _listSpreadSections(renderer: FixedLayout, book: FoliateBook, key: number): number[] {
        const last = this._findLastSectionOfSpread(renderer, book, key);
        return last === key ? [key] : [key, last];
    }

    /** The position of the spread that holds section [sectionIndex]; null when no spread does. */
    private _findSpreadIndex(
        renderer: FixedLayout,
        book: FoliateBook,
        sectionIndex: number,
    ): number | null {
        const section = book.sections[sectionIndex];
        return section === undefined ? null : renderer.getSpreadOf(section)?.index ?? null;
    }

    /**
     * Whether [renderer] is foliate's `FixedLayout`, told by the one thing the
     * paginator has not: the spreads it answers for. Not `instanceof`: that
     * would import `fixed-layout.js` here, which registers its element when
     * it is evaluated (gotcha #43).
     */
    private _isFixedLayoutRenderer(renderer: Paginator | FixedLayout): renderer is FixedLayout {
        return 'getSpreadOf' in renderer;
    }

    /** The index of the section [item] points at; -1 when it points at none the spine holds. */
    private async _findTocSectionIndexAsync(
        book: FoliateBook,
        sectionIds: string[],
        item: FoliateTocItem,
    ): Promise<number> {
        // An entry that links nowhere carries a null href.
        if (typeof item.href !== 'string') {
            return -1;
        }
        const target = await book.splitTOCHref?.(item.href);
        return target ? sectionIds.indexOf(target[0]) : -1;
    }

    /** [items] and every entry below them, in reading order. */
    private _listTocItems(items: FoliateTocItem[]): FoliateTocItem[] {
        return items.flatMap((item) => [item, ...this._listTocItems(item.subitems ?? [])]);
    }
}
