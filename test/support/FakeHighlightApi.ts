/**
 * The CSS Custom Highlight API on a section document's window, which jsdom
 * lacks: `CSS.highlights`, the registry a `::highlight(name)` rule paints
 * from, and the `Highlight` constructor. An engine before iOS 17.2 has
 * neither, and some engines only one of them. The read-aloud mark never uses
 * it; tests give a window the API to show that the mark is the
 * same with it and that the registry stays empty.
 */

import { FakeCssNamespace } from './FakeCssNamespace';

/** A `Highlight` as the fake API builds it: the ranges it was given. */
export class FakeHighlight {
    readonly ranges: Range[];

    constructor(...ranges: Range[]) {
        this.ranges = ranges;
    }
}

/** Gives [doc]'s window the whole API; it registers into the returned map, name → highlight. */
export function installHighlightApi(doc: Document): Map<string, FakeHighlight> {
    const highlightMap = new Map<string, FakeHighlight>();
    (doc.defaultView as any).CSS = new FakeCssNamespace(highlightMap);
    installHighlightConstructorOnly(doc);
    return highlightMap;
}

/** Gives [doc]'s window the `Highlight` constructor and no `CSS.highlights`. */
export function installHighlightConstructorOnly(doc: Document): void {
    (doc.defaultView as any).Highlight = FakeHighlight;
}
