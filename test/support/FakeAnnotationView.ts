/** What a `<foliate-view>`'s renderer answers `getContents()` with: no document is loaded. */
class FakeEmptyRenderer {
    readonly getContents = jest.fn().mockReturnValue([]);
}

/**
 * A `<foliate-view>` as `HighlightService` drives it: real events, annotations
 * added and deleted, and no book. [resolvedNavigation] is what `resolveNavigation`
 * answers for every target, and `resolveCFI` for every CFI.
 */
export class FakeAnnotationView extends EventTarget {
    readonly addAnnotation = jest.fn().mockResolvedValue(undefined);

    readonly deleteAnnotation = jest.fn().mockResolvedValue(undefined);

    readonly resolveNavigation: jest.Mock;

    readonly resolveCFI = jest.fn((cfi: string): unknown => this.resolveNavigation(cfi));

    readonly renderer = new FakeEmptyRenderer();

    constructor(resolvedNavigation: unknown = null) {
        super();
        this.resolveNavigation = jest.fn().mockReturnValue(resolvedNavigation);
    }
}

/** The bridge `HighlightService` reads: the view. */
export class FakeAnnotationReaderRepository {
    readonly stopPreloadedPageWait = jest.fn();

    constructor(readonly view: FakeAnnotationView) {}
}
