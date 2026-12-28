import { buildFoliateFixedLayoutDataSource } from './CoreParts';
import { FakeLoadedContent } from './FakeLoadedContent';

/** The paginator: the sections it holds, which a test may change with `getContents.mockReturnValue`. */
class FakeLookupRenderer {
    readonly getContents: jest.Mock;

    constructor(contents: FakeLoadedContent[]) {
        this.getContents = jest.fn().mockReturnValue(contents);
    }
}

/** The view of no book: its paginator, and a `getCFI` that gives [cfi] for every position. */
class FakeLookupView {
    readonly book = null;

    readonly renderer: FakeLookupRenderer;

    readonly getCFI: jest.Mock;

    constructor(contents: FakeLoadedContent[], cfi: string) {
        this.renderer = new FakeLookupRenderer(contents);
        this.getCFI = jest.fn().mockReturnValue(cfi);
    }
}

/**
 * The foliate bridge `LookupService` reads: a view whose paginator holds
 * [contents], and whose `getCFI` gives the same CFI for every position.
 */
export class FakeLookupReaderRepository {
    readonly view: FakeLookupView;

    readonly stopPreloadedPageWait = jest.fn();

    private readonly _foliateFixedLayoutDataSource = buildFoliateFixedLayoutDataSource();

    constructor(contents: FakeLoadedContent[] = [], cfi: string = 'epubcfi(/6/4!/4/2/1:0)') {
        this.view = new FakeLookupView(contents, cfi);
    }

    /** The frame's scale, read as the real repository reads it. */
    readFrameScale(doc: Document): number {
        return this._foliateFixedLayoutDataSource.readFrameScale(doc);
    }
}
