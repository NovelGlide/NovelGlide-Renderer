import { FoliateFixedLayoutShapeEnum } from '../entities/FoliateFixedLayoutShapeEnum';
import type { FoliateBook } from '../types/FoliateBook';

/**
 * foliate's paginator `max-inline-size` default, which `canRenderSpread`
 * reads while Flutter has not set one.
 */
const DEFAULT_MAX_INLINE_SIZE_PX = 720;

/** The fewest columns a request must ask for to want pages side by side. */
const PAIR_COLUMN_COUNT = 2;

/**
 * Decides whether a fixed-layout book shows its pages one at a time or in
 * pairs, and hands the decision to foliate through the book's
 * `rendition.spread`, the one thing `FixedLayout.open` builds its spreads from.
 *
 * The reader owns it, as it does a reflowed book's column count: a pair is
 * shown when the reader asked for two columns (`setSpreadMode`) and the
 * container has room for two, by the same width test the paginator makes,
 * whatever the book's own `spread` says and whatever the screen's shape (the
 * book's `landscape` and `auto` would show one page on a tall screen however
 * wide it is). Anything else is a page at a time.
 */
export class FoliateFixedLayoutShaper {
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
    decide(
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
    apply(book: FoliateBook, shape: FoliateFixedLayoutShapeEnum): void {
        if (!this.isFixedLayoutBook(book)) {
            return;
        }
        book.rendition = { ...book.rendition, spread: shape };
    }
}
