import { buildReadAloudService } from '../../../../support/ReadAloudServiceBuilder';
import { ReportedErrors } from '../../../../support/ReportedErrors';

/**
 * `ReadAloudService`: an error that is not a section foliate cannot
 * read (here `getCFI` throwing for a section that was found) leaves the
 * answer to each of the four requests rejected, and reaches Flutter as a
 * `reportError` with its message and stack (one test per request).
 */

const HREF = 'OEBPS/ch0.xhtml';
const CFI = 'epubcfi(/6/2!/4/2/1:0)';

/** The four requests, each as Dart sends it. */
const REQUESTS: ReadonlyArray<readonly [string, unknown]> = [
    ['readAloudSentences', { requestId: 'r1', sectionHref: HREF, cfi: null, count: 3 }],
    ['readAloudSentenceBefore', { requestId: 'r1', sectionHref: HREF, cfi: null }],
    ['readAloudElementRanges', { requestId: 'r1', sectionHref: HREF, elementIds: ['e'] }],
    ['readAloudOffsetInRange', {
        requestId: 'r1', sectionHref: HREF, startCfi: CFI, endCfi: CFI, cfi: CFI,
    }],
];

const reported = new ReportedErrors();

/** A section of the book, by its id. */
class FakeSection {
    constructor(readonly id: string) {}
}

/** A book of one section. */
class FakeOneSectionBook {
    readonly sections = [new FakeSection(HREF)];
}

/** A view whose `getCFI` throws [error]. */
class FakeThrowingCfiView {
    readonly book = new FakeOneSectionBook();

    readonly getCFI: jest.Mock;

    constructor(error: Error) {
        this.getCFI = jest.fn(() => { throw error; });
    }
}

/** A bridge over a view whose `getCFI` throws [error]. */
class FakeThrowingCfiReaderRepository {
    readonly view: FakeThrowingCfiView;

    readonly readLaidOutSectionAsync = jest.fn();

    constructor(error: Error) {
        this.view = new FakeThrowingCfiView(error);
    }
}

describe('ReadAloudService — errors an answer rejects with', () => {

    beforeEach(() => {
        reported.install();
    });

    afterEach(() => {
        reported.uninstall();
    });

    it.each(REQUESTS)('%s whose section position cannot be written: the rejection is reported', async (route, request) => {
        const error = new Error('getCFI failed');
        buildReadAloudService(reported.flutterChannelDataSource, new FakeThrowingCfiReaderRepository(error) as never);

        reported.flutterChannelDataSource.receive(route, request);
        await reported.settleAsync();

        expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
    });
});
