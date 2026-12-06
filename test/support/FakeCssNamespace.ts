import type { FakeHighlight } from './FakeHighlightApi';

/** A window's `CSS` holding the registry [highlights]. */
export class FakeCssNamespace {
    constructor(readonly highlights: Map<string, FakeHighlight>) {}
}
