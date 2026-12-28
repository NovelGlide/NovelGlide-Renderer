import { FakeCfiReaderRepository } from '../../../../support/FakeCfiReaderRepository';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { buildReadAloudService } from '../../../../support/ReadAloudServiceBuilder';
import { ReportedErrors } from '../../../../support/ReportedErrors';

/**
 * `ReadAloudService`: an error that leaves the answer to a
 * `readAloudHighlight` rejected reaches Flutter as a `reportError` with its
 * message and stack (one test per place the answer is started: a sentence
 * of the element marked already, and a sentence marked anew).
 */

const SECTION_INDEX = 2;

/** A sentence of the element "e" in section 2. */
const HIGHLIGHT = { startCfi: 'epubcfi(/6/6!/4/2/1:0)', endCfi: 'epubcfi(/6/6!/4/2/1:4)', elementId: 'e' };

const reported = new ReportedErrors();

/** Where a CFI leads: the section [index], an anchor that is never read. */
class FakeSectionTarget {
    readonly anchor = jest.fn();

    constructor(readonly index: number) {}
}

/** The paginator, whose contents cannot be read once [isReadingFails] is set. */
class FakeFailingRenderer {
    isReadingFails = false;

    constructor(private readonly _error: Error) {}

    readonly getContents = jest.fn((): FakeLoadedContent[] => {
        if (this.isReadingFails) {
            throw this._error;
        }
        return [];
    });
}

/** The view of a book whose every CFI leads to section 2. */
class FakeFailingView {
    readonly resolveCFI = jest.fn().mockReturnValue(new FakeSectionTarget(SECTION_INDEX));

    readonly renderer: FakeFailingRenderer;

    constructor(error: Error) {
        this.renderer = new FakeFailingRenderer(error);
    }
}

/** A bridge over a view that throws [error] when asked for the page in view once told to. */
class FakeFailingReaderRepository extends FakeCfiReaderRepository {
    readonly view: FakeFailingView;

    readonly getAllLoadedContents = jest.fn().mockReturnValue([]);

    readonly isViewSettled = false;

    readonly followVoiceAsync = jest.fn().mockResolvedValue(undefined);

    readonly stopFollowingVoice = jest.fn();

    readonly followVoiceSection = jest.fn();

    readonly releaseVoiceSections = jest.fn();

    findShownSectionIndex(): number | null {
        const [active] = this.view.renderer.getContents();
        return active === undefined ? null : active.index;
    }

    findActiveDocument(index: number): Document | null {
        return this.view.renderer.getContents().find((content) => content.index === index)?.doc ?? null;
    }

    constructor(error: Error) {
        super();
        this.view = new FakeFailingView(error);
    }
}

describe('ReadAloudService — errors the answer rejects with', () => {
    let error: Error;
    let bridge: FakeFailingReaderRepository;

    /** The service, its view throwing `error` when asked for the page in view once told to. */
    function buildReadAloudServiceOver(): void {
        bridge = new FakeFailingReaderRepository(error);
        buildReadAloudService(reported.flutterChannelDataSource, bridge as never);
    }

    beforeEach(() => {
        reported.install();
        error = new Error('measure failed');
    });

    afterEach(() => {
        reported.uninstall();
    });

    it('another sentence of the element marked: the rejection of its answer is reported', async () => {
        buildReadAloudServiceOver();
        reported.flutterChannelDataSource.receive('readAloudHighlight', HIGHLIGHT);
        await reported.settleAsync();
        expect(reported.reports).toEqual([]);
        bridge.view.renderer.isReadingFails = true;

        reported.flutterChannelDataSource.receive('readAloudHighlight', HIGHLIGHT);
        await reported.settleAsync();

        expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
    });

    it('a sentence marked anew: the rejection of its answer is reported', async () => {
        buildReadAloudServiceOver();
        bridge.view.renderer.isReadingFails = true;

        reported.flutterChannelDataSource.receive('readAloudHighlight', HIGHLIGHT);
        await reported.settleAsync();

        expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
    });
});
