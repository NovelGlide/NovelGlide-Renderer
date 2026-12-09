import { FoliateFixedLayoutPlaceFinder } from '@src/foliate/runners/FoliateFixedLayoutPlaceFinder';
import type { FoliateBook } from '@src/foliate/types/FoliateBook';
import { FakeBookSection } from '../../support/FakeBookSection';

/**
 * `FoliateFixedLayoutPlaceFinder`: where the spread of a fixed-layout book in
 * view sits, which foliate's `FixedLayout` does not say.
 *
 * The renderer is a stand-in with the three things the finder reads: `index`
 * (the section on screen), `getSpreadOf(section)` and the frames in its shadow
 * root. A spread holds the sections the test gives the same spread number.
 *
 * Techniques: equivalence partitioning (a spread shown whole, a spread shown a
 * page at a time), boundary-value (the first and last section, a one-section
 * book), decision-table (`atStart` / `atEnd` over spread and page).
 */

/** One page's frame, as `FixedLayout` builds it: an `iframe` in a `div`. */
class FakePageFrame {
    constructor(readonly isFrameHidden = false, readonly isParentHidden = false) {}
}

/** The stand-in `FixedLayout`: [spreadOfSection] holds the spread number of each section. */
class FakeFixedLayout extends HTMLElement {
    index = 0;

    /** The spread number of each section; undefined for a section no spread holds. */
    spreadOfSection: (number | undefined)[] = [];

    getSpreadOf(section: FakeBookSection): { index: number; side: string } | undefined {
        const index = this.spreadOfSection[Number(section.id)];
        return index === undefined ? undefined : { index, side: 'left' };
    }

    /** Fills the shadow root with a frame for each of [frames]. */
    showFrames(frames: FakePageFrame[]): void {
        const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
        root.replaceChildren(...frames.map((frame) => {
            const parent = document.createElement('div');
            const iframe = document.createElement('iframe');
            parent.style.display = frame.isParentHidden ? 'none' : 'block';
            iframe.style.display = frame.isFrameHidden ? 'none' : 'block';
            parent.append(iframe);
            return parent;
        }));
    }

    /**
     * Fills the shadow root with a frame for each of [frames], each straight
     * in the root: an element whose parent is a shadow root has no
     * `parentElement`.
     */
    showBareFrames(frames: FakePageFrame[]): void {
        const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
        root.replaceChildren(...frames.map((frame) => {
            const iframe = document.createElement('iframe');
            iframe.style.display = frame.isFrameHidden ? 'none' : 'block';
            return iframe;
        }));
    }
}

customElements.define('fake-fixed-layout', FakeFixedLayout);

describe('FoliateFixedLayoutPlaceFinder', () => {
    const finder = new FoliateFixedLayoutPlaceFinder();

    /** A book of one section for each of [spreadOfSection]'s entries, named by their position. */
    function buildBook(spreadOfSection: number[]): FoliateBook {
        return { sections: spreadOfSection.map((_, index) => new FakeBookSection(String(index))) } as never;
    }

    /** A renderer showing section [index] of the sections [spreadOfSection] lays out in spreads. */
    function buildRenderer(
        spreadOfSection: (number | undefined)[],
        index: number,
        frames: FakePageFrame[],
    ): FakeFixedLayout {
        const renderer = document.createElement('fake-fixed-layout') as FakeFixedLayout;
        renderer.index = index;
        renderer.spreadOfSection = spreadOfSection;
        renderer.showFrames(frames);
        return renderer;
    }

    /** Two pages on screen: a spread shown whole. */
    const TWO_PAGES = [new FakePageFrame(), new FakePageFrame()];

    /** One page on screen: a spread shown a page at a time. */
    const ONE_PAGE = [new FakePageFrame(), new FakePageFrame(true)];

    // Sections 0 and 1 are the first spread, 2 and 3 the second, 4 the last.
    const SPREADS = [0, 0, 1, 1, 2];

    it('has no place for a renderer that is not fixed-layout', () => {
        const paginator = document.createElement('div');

        expect(finder.findPlace(paginator as never, buildBook(SPREADS))).toBeNull();
    });

    describe('a spread shown whole', () => {
        it('is the start of the book on its first spread', () => {
            const place = finder.findPlace(buildRenderer(SPREADS, 0, TWO_PAGES) as never, buildBook(SPREADS));

            expect(place).toMatchObject({ isAtStart: true, isAtEnd: false, pageCount: 2 });
        });

        it('is the start of the book on its first spread even when the section on screen is the right one', () => {
            const place = finder.findPlace(buildRenderer(SPREADS, 1, TWO_PAGES) as never, buildBook(SPREADS));

            expect(place).toMatchObject({ isAtStart: true, isAtEnd: false });
        });

        it('is neither end of the book on a spread in the middle', () => {
            const place = finder.findPlace(buildRenderer(SPREADS, 2, TWO_PAGES) as never, buildBook(SPREADS));

            expect(place).toMatchObject({ isAtStart: false, isAtEnd: false });
        });

        it('is the end of the book on its last spread, whichever of its sections is on screen', () => {
            const lastSpread = [0, 1, 1];

            const place = finder.findPlace(buildRenderer(lastSpread, 1, TWO_PAGES) as never, buildBook(lastSpread));

            expect(place).toMatchObject({ isAtStart: false, isAtEnd: true, pageCount: 2 });
        });

        it('is both ends of a book with one spread', () => {
            const one = [0, 0];

            const place = finder.findPlace(buildRenderer(one, 0, TWO_PAGES) as never, buildBook(one));

            expect(place).toMatchObject({ isAtStart: true, isAtEnd: true });
        });
    });

    describe('a section no spread holds', () => {
        it('is neither end of the book, and asking for it does not throw', () => {
            // Section 1 is on screen but the renderer places only sections 0 and 2.
            const renderer = buildRenderer([0, undefined, 1], 1, TWO_PAGES);

            const place = finder.findPlace(renderer as never, buildBook([0, 0, 1]));

            expect(place).toMatchObject({ isAtStart: false, isAtEnd: false, pageCount: 2 });
        });
    });

    describe('a spread shown a page at a time', () => {
        it('is the start of the book on the first page of its first spread', () => {
            const place = finder.findPlace(buildRenderer(SPREADS, 0, ONE_PAGE) as never, buildBook(SPREADS));

            expect(place).toMatchObject({ isAtStart: true, isAtEnd: false, pageCount: 1 });
        });

        it('is not the start of the book on the second page of its first spread', () => {
            const place = finder.findPlace(buildRenderer(SPREADS, 1, ONE_PAGE) as never, buildBook(SPREADS));

            expect(place).toMatchObject({ isAtStart: false, isAtEnd: false });
        });

        it('is not the end of the book on the first page of its last spread', () => {
            const lastSpread = [0, 1, 1];

            const place = finder.findPlace(buildRenderer(lastSpread, 1, ONE_PAGE) as never, buildBook(lastSpread));

            expect(place).toMatchObject({ isAtStart: false, isAtEnd: false });
        });

        it('is the end of the book on the last page of its last spread', () => {
            const lastSpread = [0, 1, 1];

            const place = finder.findPlace(buildRenderer(lastSpread, 2, ONE_PAGE) as never, buildBook(lastSpread));

            expect(place).toMatchObject({ isAtStart: false, isAtEnd: true });
        });

        it('is both ends of a book with one section', () => {
            const place = finder.findPlace(buildRenderer([0], 0, ONE_PAGE) as never, buildBook([0]));

            expect(place).toMatchObject({ isAtStart: true, isAtEnd: true, pageCount: 1 });
        });
    });

    describe('the pages on screen', () => {
        it('count a frame hidden by itself out', () => {
            const frames = [new FakePageFrame(), new FakePageFrame(true)];

            const place = finder.findPlace(buildRenderer(SPREADS, 0, frames) as never, buildBook(SPREADS));

            expect(place?.pageCount).toBe(1);
        });

        it('count a frame whose parent is hidden out', () => {
            const frames = [new FakePageFrame(), new FakePageFrame(false, true)];

            const place = finder.findPlace(buildRenderer(SPREADS, 0, frames) as never, buildBook(SPREADS));

            expect(place?.pageCount).toBe(1);
        });

        it('count a frame with no parent element by its own display', () => {
            const renderer = buildRenderer(SPREADS, 0, TWO_PAGES);
            renderer.showBareFrames([new FakePageFrame(), new FakePageFrame(true)]);

            const place = finder.findPlace(renderer as never, buildBook(SPREADS));

            expect(place?.pageCount).toBe(1);
        });

        it('are never fewer than one, with every frame hidden', () => {
            const frames = [new FakePageFrame(true), new FakePageFrame(false, true)];

            const place = finder.findPlace(buildRenderer(SPREADS, 0, frames) as never, buildBook(SPREADS));

            expect(place?.pageCount).toBe(1);
        });

        it('are one before the renderer has a shadow root', () => {
            const renderer = document.createElement('fake-fixed-layout') as FakeFixedLayout;
            renderer.spreadOfSection = SPREADS;

            const place = finder.findPlace(renderer as never, buildBook(SPREADS));

            expect(place?.pageCount).toBe(1);
        });
    });
});
