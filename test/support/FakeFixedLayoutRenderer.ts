import { FakeFoliateRenderer } from './FakeFoliateViewElement';
import type { FakeBookSection } from './FakeBookSection';

/**
 * The `FixedLayout` a stand-in view holds once a fixed-layout book is open: the
 * section on screen ([index]), the spread each section is in
 * ([spreadOfSection], by the section's position) and as many page frames in its
 * shadow root as [pageCount] says are on screen, which is all the reader reads
 * of it. It has no `page`, `pages` or `atStart` of a paginator's worth: the
 * reader must not need them.
 */
export class FakeFixedLayoutRenderer extends FakeFoliateRenderer {
    /** The section on screen. */
    index = 0;

    constructor(readonly spreadOfSection: number[], pageCount = 2) {
        super();
        this.showPages(pageCount);
    }

    /** Where the spread that holds [section] is, as foliate's `getSpreadOf` answers; undefined for none. */
    getSpreadOf(section: FakeBookSection): { index: number; side: string } | undefined {
        const index = this.spreadOfSection[Number(section.id)];
        return index === undefined ? undefined : { index, side: 'left' };
    }

    /** Puts [pageCount] visible frames and as many hidden ones as a spread has sides left in the shadow root. */
    showPages(pageCount: number): void {
        const host = document.createElement('div');
        const root = host.attachShadow({ mode: 'open' });
        const frames = [0, 1].map((side) => {
            const parent = document.createElement('div');
            const iframe = document.createElement('iframe');
            parent.style.display = side < pageCount ? 'block' : 'none';
            parent.append(iframe);
            return parent;
        });
        root.append(...frames);
        this.shadowRoot = root;
    }
}
