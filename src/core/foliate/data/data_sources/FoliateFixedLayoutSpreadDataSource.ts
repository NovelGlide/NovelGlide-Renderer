import type { FixedLayout } from '@foliate/fixed-layout.js';
import type { View } from '@foliate/view.js';

import { FoliateFixedLayoutPlaceEntity } from '../../domain/entities/FoliateFixedLayoutPlaceEntity';
import type { FoliateBook } from '../../types/FoliateBook';

/** What `FixedLayout.getSpreadOf` calls the side of a page that stands on its own. */
const CENTER_SIDE = 'center';

/**
 * The spreads of a fixed-layout book, which foliate's `FixedLayout` answers
 * for one section at a time (`getSpreadOf`) and says nothing more of: no page
 * count, no chapter, no sense of the book's ends. This tells which spread a
 * section is in, which spread comes before or after one, and where the spread
 * in view sits in its chapter and in the book. A spread is named by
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
export class FoliateFixedLayoutSpreadDataSource {
    /**
     * The key of the spread that holds section [sectionIndex]; null when no
     * spread does, or [renderer] is not a fixed-layout one.
     */
    findKey(
        renderer: View['renderer'],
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
    findNeighbourKey(
        renderer: View['renderer'],
        book: FoliateBook,
        sectionIndex: number,
        dir: 1 | -1,
    ): number | null {
        const key = this.findKey(renderer, book, sectionIndex);
        if (key === null || !this._isFixedLayoutRenderer(renderer)) {
            return null;
        }
        const start = dir === 1 ? this._findLastSection(renderer, book, key) : key;
        for (let index = start + dir; book.sections[index] !== undefined; index += dir) {
            if (this._findSpreadIndex(renderer, book, index) !== null) {
                // The first section met past the spread; its key is its own
                // (going back it may be the second of its spread).
                return this.findKey(renderer, book, index);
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
        renderer: View['renderer'],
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
        const lastSection = sections.length - 1;
        const bookLastSpreadIndex = this._findSpreadIndexOrFirst(renderer, book, lastSection);
        const [chapterFirst, chapterLast] = FoliateFixedLayoutSpreadDataSource._findChapterSections(
            chapterStarts,
            sectionIndex,
            sections.length,
        );
        const firstSpreadIndex = this._findSpreadIndexOrFirst(renderer, book, chapterFirst);
        const lastSpreadIndex = this._findSpreadIndexOrFirst(renderer, book, chapterLast);

        const isPair = here !== undefined && here.side !== CENTER_SIDE;
        return new FoliateFixedLayoutPlaceEntity(
            sectionIndex,
            spreadIndex === 0,
            spreadIndex === bookLastSpreadIndex,
            isPair ? 2 : 1,
            spreadIndex - firstSpreadIndex + 1,
            lastSpreadIndex - firstSpreadIndex + 1,
            (spreadIndex + 1) / (bookLastSpreadIndex + 1),
        );
    }

    /**
     * The first and last section of the chapter holding [sectionIndex]: from
     * the last start at or before it up to the section before the next start.
     */
    private static _findChapterSections(
        chapterStarts: number[],
        sectionIndex: number,
        sectionCount: number,
    ): [number, number] {
        const firstSection = chapterStarts.filter((start) => start <= sectionIndex).pop() ?? 0;
        const nextFirstSection = chapterStarts.find((start) => start > sectionIndex)
            ?? sectionCount;
        return [firstSection, nextFirstSection - 1];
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

    /**
     * Whether [renderer] is foliate's `FixedLayout`, told by the one thing the
     * paginator has not: the spreads it answers for. Not `instanceof`: that
     * would import `fixed-layout.js` here, which registers its element when
     * it is evaluated (gotcha #43).
     */
    private _isFixedLayoutRenderer(renderer: View['renderer']): renderer is View['renderer'] & FixedLayout {
        return 'getSpreadOf' in renderer;
    }
}
