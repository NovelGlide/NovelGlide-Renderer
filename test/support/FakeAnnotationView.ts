/** What a `<foliate-view>`'s renderer answers `getContents()` with: no document is loaded. */
class FakeEmptyRenderer {
    readonly getContents = jest.fn().mockReturnValue([]);
}

/**
 * A `<foliate-view>` as `HighlightService` drives it: real events, annotations
 * added and deleted, and no book. [resolvedNavigation] is what `resolveNavigation`
 * answers for every target.
 */
export class FakeAnnotationView extends EventTarget {
    readonly addAnnotation = jest.fn().mockResolvedValue(undefined);

    readonly deleteAnnotation = jest.fn().mockResolvedValue(undefined);

    readonly resolveNavigation: jest.Mock;

    readonly renderer = new FakeEmptyRenderer();

    constructor(resolvedNavigation: unknown = null) {
        super();
        this.resolveNavigation = jest.fn().mockReturnValue(resolvedNavigation);
    }
}

/** The bridge `HighlightService` reads: the view, and the wait for a paint, over at once unless a test holds it. */
export class FakeAnnotationReaderRepository {
    readonly waitForPaintCommitAsync = jest.fn().mockResolvedValue(undefined);

    constructor(readonly view: FakeAnnotationView) {}
}
