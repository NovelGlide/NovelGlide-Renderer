import type { FixedLayout } from '@foliate/fixed-layout.js';
import type { View } from '@foliate/view.js';

import { FoliateFixedLayoutPlaceEntity } from '../../domain/entities/FoliateFixedLayoutPlaceEntity';
import type { FoliateBook } from '../../types/FoliateBook';

/** What `FixedLayout.getSpreadOf` calls the side of a page that stands on its own. */
const CENTER_SIDE = 'center';

/**
 * Works out where the spread in view of a fixed-layout book sits, which
 * foliate's `FixedLayout` does not say: it has no page count, no chapter and
 * no sense of the book's ends. It knows the section on screen and which
 * spread holds any section, and the spreads are built from the sections in
 * spine order, so the book's first spread holds the first section and its
 * last the last.
 *
 * The page is the spread, in a book shown a page at a time and in pairs
 * alike: a pair turns as one page, as two columns of a reflowed book do.
 * The reader's chapter is the run of sections the book's table of contents
 * marks (`FoliateFixedLayoutChapterDataSource`), counted in spreads.
 */
export class FoliateFixedLayoutPlaceDataSource {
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
        if (!this._isFixedLayout(renderer)) {
            return null;
        }
        const { sections } = book;
        const sectionIndex = renderer.index;
        const here = renderer.getSpreadOf(sections[sectionIndex]);
        const spreadIndex = here?.index ?? 0;
        const bookLastSpreadIndex = this._findSpreadIndex(renderer, book, sections.length - 1);

        // The chapter holds the sections from the last start at or before the
        // one in view up to the section before the next start.
        const firstSection = chapterStarts.filter((start) => start <= sectionIndex).pop() ?? 0;
        const nextFirstSection = chapterStarts.find((start) => start > sectionIndex)
            ?? sections.length;
        const firstSpreadIndex = this._findSpreadIndex(renderer, book, firstSection);
        const lastSpreadIndex = this._findSpreadIndex(renderer, book, nextFirstSection - 1);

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
     * The index of the spread that holds [book]'s section [sectionIndex]; 0 for
     * a section no spread holds, which only a foliate fault leaves out.
     */
    private _findSpreadIndex(
        renderer: FixedLayout,
        book: FoliateBook,
        sectionIndex: number,
    ): number {
        return renderer.getSpreadOf(book.sections[sectionIndex])?.index ?? 0;
    }
}
