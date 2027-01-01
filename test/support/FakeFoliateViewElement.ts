import type { FoliateHrefTarget } from '@src/core/foliate/types/FoliateHrefTarget';

import { FakeBookSection } from './FakeBookSection';

/** The book of a stand-in view: no table of contents unless a test gives sections. */
export class FakeEmptyBook {
    readonly toc: unknown[] = [];

    readonly dir = 'ltr';

    /** No layout of its own, so a reflowed book; a fixed-layout fake gives `pre-paginated` and its spread. */
    rendition: { layout?: string; spread?: string } = {};

    constructor(readonly sections: FakeBookSection[] = []) {}

    /** The section whose id is [href]'s file; null when none is. */
    resolveHref(href: string): FoliateHrefTarget | null {
        const index = this.sections.findIndex((section) => section.id === href.split('#')[0]);
        return index === -1 ? null : { index, anchor: () => 0 };
    }
}

/**
 * The paginator every stand-in view shares: each thing the reader asks of it is
 * a mock, and `render`, `getAttribute`, `shadowRoot`, `start` and `size` exist
 * only once a test gives them.
 */
export class FakeFoliateRenderer extends EventTarget {
    readonly setStyles = jest.fn();

    readonly setAttribute = jest.fn();

    readonly removeAttribute = jest.fn();

    readonly toggleAttribute = jest.fn();

    readonly getContents = jest.fn().mockReturnValue([]);

    page = 1;

    pages = 4;

    // `scrollToAnchor` and `atStart` are read by the start-page re-alignment (gotcha #13).
    readonly scrollToAnchor = jest.fn().mockResolvedValue(undefined);

    atStart = false;

    // `gotoAsync` to a section turns the paginator through this; each case sets how its turns land.
    readonly goTo = jest.fn();

    render?: jest.Mock;

    getAttribute?: jest.Mock;

    shadowRoot?: ShadowRoot | null;

    start?: number;

    size?: number;
}

/** A `<foliate-view>` the reader creates, with a mock for each thing it asks of it. */
export class FakeFoliateViewElement extends HTMLElement {
    readonly open = jest.fn().mockResolvedValue(undefined);

    readonly init = jest.fn().mockResolvedValue(undefined);

    readonly goTo = jest.fn().mockResolvedValue({ index: 0 });

    readonly goToFraction = jest.fn().mockResolvedValue(undefined);

    readonly next = jest.fn().mockResolvedValue(undefined);

    readonly prev = jest.fn().mockResolvedValue(undefined);

    readonly close = jest.fn();

    // `reportToc` asks foliate for the title of every section the TOC walk named nothing for.
    readonly getProgressOf = jest.fn().mockReturnValue({ tocItem: null });

    readonly resolveNavigation = jest.fn().mockReturnValue({ index: 0 });

    // foliate-js `View.getCFI` with no range: the section's own CFI, the spine step of section [index].
    readonly getCFI = jest.fn((index: number) => `epubcfi(/6/${(index + 1) * 2})`);

    renderer: FakeFoliateRenderer | null = null;

    // foliate-js `View.isFixedLayout` is false until a pre-paginated book opens.
    isFixedLayout = false;

    book: FakeEmptyBook = new FakeEmptyBook();

    lastLocation: unknown = null;

    // foliate-js `View.mediaOverlay` is always null or an engine, never undefined.
    mediaOverlay: unknown = null;
}

const FAKE_VIEW_TAG = 'fake-foliate-view';

if (customElements.get(FAKE_VIEW_TAG) === undefined) {
    customElements.define(FAKE_VIEW_TAG, FakeFoliateViewElement);
}

/** A new stand-in `<foliate-view>` over [renderer], made with [createElement] (the real one, not the test's spy). */
export function createFakeFoliateView(
    createElement: (tag: string) => HTMLElement,
    renderer: FakeFoliateRenderer,
): FakeFoliateViewElement {
    const view = createElement(FAKE_VIEW_TAG) as FakeFoliateViewElement;
    view.renderer = renderer;
    return view;
}
