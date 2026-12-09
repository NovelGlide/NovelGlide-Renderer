import type { FixedLayout } from '@foliate/fixed-layout.js';
import type { View } from '@foliate/view.js';

import { FoliateFixedLayoutPlaceEntity } from '../entities/FoliateFixedLayoutPlaceEntity';
import type { FoliateBook } from '../types/FoliateBook';
import type { FoliateSection } from '../types/FoliateSection';

/**
 * Works out where the spread in view of a fixed-layout book sits, which
 * foliate's `FixedLayout` does not say: it has no page count and no sense of
 * the book's ends. It knows the section on screen and which spread holds any
 * section, and the spreads are built from the sections in spine order, so
 * the book's first spread holds the first section and its last the last.
 */
export class FoliateFixedLayoutPlaceFinder {
    /**
     * The place of [renderer]'s spread in [book]; null when [renderer] is not
     * a fixed-layout one. Only valid once a spread has been shown:
     * `FixedLayout.index` reads a spread that does not exist before.
     */
    findPlace(renderer: View['renderer'], book: FoliateBook): FoliateFixedLayoutPlaceEntity | null {
        if (!this._isFixedLayout(renderer)) {
            return null;
        }
        const { sections } = book;
        const at = this._findSpreadIndex.bind(this, renderer);
        const sectionIndex = renderer.index;
        const spreadIndex = at(sections[sectionIndex]);
        const pageCount = this._countVisiblePages(renderer);
        // Two pages on screen are the whole spread; one is a spread shown a
        // page at a time (a portrait screen), where it is the book's first or
        // last place only on the spread's first or last page.
        const isWholeSpread = pageCount >= 2;
        const isFirstSpread = spreadIndex === at(sections[0]);
        const isLastSpread = spreadIndex === at(sections[sections.length - 1]);
        const isFirstPage = at(sections[sectionIndex - 1]) !== spreadIndex;
        const isLastPage = at(sections[sectionIndex + 1]) !== spreadIndex;
        return new FoliateFixedLayoutPlaceEntity(
            isFirstSpread && (isWholeSpread || isFirstPage),
            isLastSpread && (isWholeSpread || isLastPage),
            pageCount,
        );
    }

    /**
     * Whether [renderer] is foliate's `FixedLayout`, told by the one thing the
     * paginator has not: the spreads it answers for. Not `instanceof`: that
     * would import `fixed-layout.js` here, which registers its element when
     * it is evaluated, and the bridge must not evaluate a foliate module of
     * its own accord (`app/index.js` imports it once).
     */
    private _isFixedLayout(renderer: View['renderer']): renderer is View['renderer'] & FixedLayout {
        return 'getSpreadOf' in renderer;
    }

    /**
     * The index of the spread that holds [section]; null for no section (the
     * one before the first, the one after the last), which `getSpreadOf`
     * must not be asked for: it would match a spread's empty side.
     */
    private _findSpreadIndex(
        renderer: FixedLayout,
        section: FoliateSection | undefined,
    ): number | null {
        if (section === undefined) {
            return null;
        }
        return renderer.getSpreadOf(section)?.index ?? null;
    }

    /**
     * How many pages `FixedLayout` shows now, read from its frames: a blank
     * side and the side a portrait screen leaves out are both hidden. Never
     * less than 1.
     */
    private _countVisiblePages(renderer: FixedLayout): number {
        const frames = Array.from(renderer.shadowRoot?.querySelectorAll('iframe') ?? []);
        const visible = frames.filter(
            (frame) => frame.style.display !== 'none' && frame.parentElement?.style.display !== 'none',
        );
        return Math.max(visible.length, 1);
    }
}
