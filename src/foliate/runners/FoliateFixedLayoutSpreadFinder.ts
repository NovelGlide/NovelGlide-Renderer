import type { FixedLayout } from '@foliate/fixed-layout.js';
import type { View } from '@foliate/view.js';

import type { FoliateBook } from '../types/FoliateBook';

/**
 * Tells which spread a section of a fixed-layout book is in and which spread
 * comes before or after one, from `getSpreadOf` alone. A spread is named by
 * its key, the smallest index of the sections it holds: the section on its
 * first page, whichever side that page is on.
 *
 * Spreads are built from the sections in spine order, so one holds at most
 * two sections and they are next to each other; the keys of the spreads
 * therefore grow with the spine, but this never relies on a spread's own
 * position. A section can be in no spread: foliate's `open()` lets a
 * `page-spread-center` item replace the one before it when that one stands
 * alone, and the one replaced is shown by none. Such a section is a hole,
 * which every answer steps over.
 */
export class FoliateFixedLayoutSpreadFinder {
    /**
     * The key of the spread that holds section [sectionIndex]; null when no
     * spread does, or [renderer] is not a fixed-layout one.
     */
    findKey(
        renderer: View['renderer'],
        book: FoliateBook,
        sectionIndex: number,
    ): number | null {
        if (!this._isFixedLayout(renderer)) {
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
    findNeighbourKey(
        renderer: View['renderer'],
        book: FoliateBook,
        sectionIndex: number,
        dir: 1 | -1,
    ): number | null {
        const key = this.findKey(renderer, book, sectionIndex);
        if (key === null || !this._isFixedLayout(renderer)) {
            return null;
        }
        const start = dir === 1 ? this._findLastSection(renderer, book, key) : key;
        for (let index = start + dir; index >= 0 && index < book.sections.length; index += dir) {
            if (this._findSpreadIndex(renderer, book, index) !== null) {
                // The first section met past a spread's end is the first of
                // the spread it is in going forward; going back it is the
                // last, whose key its own pair gives.
                return dir === 1 ? index : this.findKey(renderer, book, index);
            }
        }
        return null;
    }

    /** The last section of the spread keyed [key]: [key], or the next when it shares the spread. */
    private _findLastSection(
        renderer: FixedLayout,
        book: FoliateBook,
        key: number,
    ): number {
        const isPairedAfter = this._findSpreadIndex(renderer, book, key + 1)
            === this._findSpreadIndex(renderer, book, key);
        return isPairedAfter ? key + 1 : key;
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

    /** Whether [renderer] is foliate's `FixedLayout`, as `FoliateFixedLayoutPlaceFinder` tells. */
    private _isFixedLayout(renderer: View['renderer']): renderer is View['renderer'] & FixedLayout {
        return 'getSpreadOf' in renderer;
    }
}
