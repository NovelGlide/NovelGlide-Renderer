import { FakeFoliateRenderer } from './FakeFoliateViewElement';
import type { FakeBookSection } from './FakeBookSection';

/**
 * The `FixedLayout` a stand-in view holds once a fixed-layout book is open: the
 * section on screen ([index]), and the spread and side each section is in
 * ([spreadOfSection] and [sideOfSection], by the section's position), which is
 * all the reader reads of it. It has no `page`, `pages` or `atStart` of a
 * paginator's worth: the reader must not need them. It answers from a table
 * and moves nowhere; `FakeTurningFixedLayoutRenderer` (`FakeFixedLayoutView.ts`)
 * builds the spreads and turns them as foliate does, for the tests of turning.
 */
export class FakeFixedLayoutRenderer extends FakeFoliateRenderer {
    /** The section on screen. */
    index = 0;

    /** The page the renderer sits in, which the container observer needs of what it watches. */
    readonly ownerDocument: Document = document;

    /** [sideOfSection] is `left` for every section when not given: a pair. */
    constructor(
        readonly spreadOfSection: number[],
        readonly sideOfSection: string[] = spreadOfSection.map(() => 'left'),
    ) {
        super();
    }

    /** Where the spread that holds [section] is, as foliate's `getSpreadOf` answers; undefined for none. */
    getSpreadOf(section: FakeBookSection): { index: number; side: string } | undefined {
        const position = Number(section.id);
        const index = this.spreadOfSection[position];
        return index === undefined ? undefined : { index, side: this.sideOfSection[position] };
    }
}
