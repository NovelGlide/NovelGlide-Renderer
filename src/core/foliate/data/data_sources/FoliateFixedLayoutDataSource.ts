import { SectionProgress } from '@foliate/progress.js';
import { getSpreads } from '@foliate/spreads.js';
import type { FoliateSpread } from '@foliate/spreads.js';

import { FoliateFixedLayoutPlaceEntity } from '../../domain/entities/FoliateFixedLayoutPlaceEntity';
import { FoliateFixedLayoutShapeEnum } from '../../domain/entities/FoliateFixedLayoutShapeEnum';
import { FoliateSpreadTableEntity } from '../../domain/entities/FoliateSpreadTableEntity';
import type { FoliateBook, FoliateTocItem } from '../../types/FoliateBook';
import type { FoliateNavigationTarget } from '../../types/FoliateNavigationTarget';
import type { FoliateSection } from '../../types/FoliateSection';

/**
 * foliate's paginator `max-inline-size` default, which `hasRoomForSpread`
 * reads while Flutter has not set one.
 */
const DEFAULT_MAX_INLINE_SIZE_PX = 720;

/**
 * The sizes foliate's `View` measures a book's progress by (`view.js`
 * `new SectionProgress(book.sections, 1500, 1600)`), so a fraction lands
 * where its own `goToFraction` would.
 */
const SIZE_PER_LOCATION = 1500;
const SIZE_PER_TIME_UNIT = 1600;

/** The fewest columns a request must ask for to want pages side by side. */
const PAIR_COLUMN_COUNT = 2;

/** A file's `layout` when it is laid out as pages (`rendition:layout-pre-paginated`). */
const PRE_PAGINATED = 'pre-paginated';

/** A book's `dir` when its pages turn from right to left. */
const RIGHT_TO_LEFT = 'rtl';

/** A book's `dir` when its pages turn from left to right. */
const LEFT_TO_RIGHT = 'ltr';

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
     * The spreads every fixed-layout view of the open book builds, for the
     * shape and direction it was last told of (`buildSpreadTable`); none until
     * then.
     */
    private _spreadTable: FoliateSpreadTableEntity = new FoliateSpreadTableEntity(
        [], [], new Map(),
    );

    /**
     * Whether section [index] of [book] is laid out as pages: its own itemref
     * says so, or the book does (our foliate fork gives every section of an
     * EPUB its `layout`). False past either end of the book.
     */
    isFixedLayoutSection(book: FoliateBook, index: number): boolean {
        const section = book.sections[index];
        if (section === undefined) {
            return false;
        }
        return (section.layout ?? book.rendition?.layout) === PRE_PAGINATED;
    }

    /** Whether any section of [book] is laid out as pages. */
    hasFixedLayoutSection(book: FoliateBook): boolean {
        return book.sections.some((_, index) => this.isFixedLayoutSection(book, index));
    }

    /** Whether [book] lays some files out as pages and others as text. */
    isMixedLayoutBook(book: FoliateBook): boolean {
        const fixedCount = book.sections
            .filter((_, index) => this.isFixedLayoutSection(book, index)).length;
        return fixedCount > 0 && fixedCount < book.sections.length;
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
     * Readies [book], a fresh one, for a view that shows section [index]: the
     * book's `rendition.layout` becomes that file's, the one thing foliate's
     * `View.open` picks `FixedLayout` or the paginator by, and a fixed-layout
     * file's book takes [shape] as its spread value, which `FixedLayout.open`
     * builds its spreads from. [isRightToLeft] is the page direction decided
     * for the whole book, null to keep the book's own: it becomes the book's
     * `dir`, which both renderers and `View.goLeft` read, and turns a first
     * page Apple's `open-to-spread` option placed for the other direction.
     */
    prepareBook(
        book: FoliateBook,
        index: number,
        shape: FoliateFixedLayoutShapeEnum,
        isRightToLeft: boolean | null,
    ): void {
        if (isRightToLeft !== null) {
            book.dir = isRightToLeft ? RIGHT_TO_LEFT : LEFT_TO_RIGHT;
            for (const section of book.sections) {
                if (section.pageSpreadFromDisplayOptions) {
                    section.pageSpread = isRightToLeft ? 'left' : 'right';
                }
            }
        }
        const isFixedLayout = this.isFixedLayoutSection(book, index);
        book.rendition = {
            ...book.rendition,
            layout: isFixedLayout ? PRE_PAGINATED : 'reflowable',
            ...(isFixedLayout ? { spread: shape } : {}),
        };
    }

    /**
     * [book] as a view opens it to show one section on its own: every page a
     * spread of its own, whatever the shape the reader's view was opened with.
     * A note's temporary view loads the note's page only, so a spread there
     * would load its neighbour too, and a `load` for each. The book is the
     * same one (it is not copied: foliate keeps private state on it), seen
     * through a view that gives `rendition` another spread. A book a
     * paginator shows is returned as it is.
     */
    showAlone<TBook extends FoliateBook>(book: TBook): TBook {
        if (book.rendition?.layout !== PRE_PAGINATED) {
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
     * Groups [book]'s fixed-layout pages as every fixed-layout view of it does
     * once readied by `prepareBook` with [shape], in the book's `dir`, and
     * keeps the result for the questions below. A reflowed book has none.
     */
    buildSpreadTable(book: FoliateBook, shape: FoliateFixedLayoutShapeEnum): void {
        const { sections } = book;
        const indexBySection = new Map<FoliateSection, number>(
            sections.map((section, index) => [section, index]),
        );
        const fixedSections = sections.map((section, index) => (
            this.isFixedLayoutSection(book, index)
                ? section
                // A file the book itself lays out as text carries no `layout`
                // where it is not an EPUB; the fork reads only this field.
                : { ...section, layout: 'reflowable' }
        ));
        const spreads = getSpreads(fixedSections, {
            rtl: book.dir === RIGHT_TO_LEFT,
            spread: shape,
        });
        const spreadSections = spreads.map((spread) => this._listSpreadPages(spread)
            .map((section) => indexBySection.get(section) ?? -1)
            .sort((a, b) => a - b));
        const spreadIndexBySection = new Map<number, number>();
        spreadSections.forEach((indexes, spreadIndex) => {
            for (const index of indexes) {
                spreadIndexBySection.set(index, spreadIndex);
            }
        });
        this._spreadTable = new FoliateSpreadTableEntity(
            spreadSections,
            spreads.map((spread) => spread.center !== undefined),
            spreadIndexBySection,
        );
    }

    /**
     * The key of the spread that holds section [sectionIndex]: the smallest
     * index of its sections. Null when no spread does: a reflowed file.
     */
    findSpreadKey(sectionIndex: number): number | null {
        const spreadIndex = this._spreadTable.spreadIndexBySection.get(sectionIndex);
        return spreadIndex === undefined ? null : this._spreadTable.spreads[spreadIndex][0];
    }

    /**
     * The section a turn from section [current] in [dir] lands on, in the
     * reading order of the whole book: the key of the next fixed-layout
     * spread, or the next reflowed file in the reading order (`linear` not
     * `no`). A fixed-layout section steps from the far end of its spread.
     * Null past either end of the book.
     */
    findNeighbourKey(book: FoliateBook, current: number, dir: 1 | -1): number | null {
        const spreadIndex = this._spreadTable.spreadIndexBySection.get(current);
        const spread = spreadIndex === undefined
            ? [current]
            : this._spreadTable.spreads[spreadIndex];
        const start = dir === 1 ? spread[spread.length - 1] : spread[0];
        for (let index = start + dir; book.sections[index] !== undefined; index += dir) {
            if (this._spreadTable.spreadIndexBySection.has(index)) {
                return this.findSpreadKey(index);
            }
            if (!this.isFixedLayoutSection(book, index) && book.sections[index].linear !== 'no') {
                return index;
            }
        }
        return null;
    }

    /**
     * Where the spread holding section [sectionIndex] sits; null when no
     * spread holds it. [chapterStarts] is the index of each chapter's first
     * section, ascending; none makes the whole book one chapter. A page of a
     * chapter is one of the chapter's spreads: its reflowed files have pages
     * of their own. The book's ends are those of the whole reading order, and
     * [bookFraction] how far into the book the reader is when the book mixes
     * reflowed files in (null: the share of the spreads up to this one).
     */
    findPlace(
        book: FoliateBook,
        sectionIndex: number,
        chapterStarts: number[],
        bookFraction: number | null,
    ): FoliateFixedLayoutPlaceEntity | null {
        const spreadIndex = this._spreadTable.spreadIndexBySection.get(sectionIndex);
        if (spreadIndex === undefined) {
            return null;
        }
        const { spreads, centred } = this._spreadTable;
        const pages = spreads[spreadIndex];
        const chapterFirst = this._findChapterFirstSection(chapterStarts, sectionIndex);
        const chapterLast = this._findChapterLastSection(
            chapterStarts, sectionIndex, book.sections.length,
        );
        const firstSpreadIndex = this._findChapterSpreadIndex(chapterFirst, chapterLast, 1)
            ?? spreadIndex;
        const lastSpreadIndex = this._findChapterSpreadIndex(chapterLast, chapterFirst, -1)
            ?? spreadIndex;
        return new FoliateFixedLayoutPlaceEntity(
            sectionIndex,
            this.findNeighbourKey(book, pages[0], -1) === null,
            this.findNeighbourKey(book, pages[pages.length - 1], 1) === null,
            centred[spreadIndex] ? 1 : PAIR_COLUMN_COUNT,
            spreadIndex - firstSpreadIndex + 1,
            lastSpreadIndex - firstSpreadIndex + 1,
            bookFraction ?? (spreadIndex + 1) / spreads.length,
            [...pages],
        );
    }

    /**
     * Where [fraction] of [book] lands, found by the size of its sections as
     * foliate's `goToFraction` finds it: the section and the fraction into
     * it. A view that lays out the other kind of file than the one the place
     * is in cannot take foliate's own jump.
     */
    findFractionTarget(book: FoliateBook, fraction: number): FoliateNavigationTarget {
        const progress = new SectionProgress(
            book.sections, SIZE_PER_LOCATION, SIZE_PER_TIME_UNIT,
        );
        const [index, anchor] = progress.getSection(fraction);
        return { index, anchor };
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

    /**
     * The position of the first spread met walking from section [from] in
     * [dir] up to [to]; null when none is between them.
     */
    private _findChapterSpreadIndex(from: number, to: number, dir: 1 | -1): number | null {
        for (let index = from; dir === 1 ? index <= to : index >= to; index += dir) {
            const spreadIndex = this._spreadTable.spreadIndexBySection.get(index);
            if (spreadIndex !== undefined) {
                return spreadIndex;
            }
        }
        return null;
    }

    /** The pages of [spread], in no order. */
    private _listSpreadPages<TSection>(spread: FoliateSpread<TSection>): TSection[] {
        return [spread.left, spread.right, spread.center]
            .filter((section): section is TSection => section !== undefined);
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
