import type { FoliateCfiTarget } from '@src/core/foliate/types/FoliateCfiTarget';
import { buildReadAloudService } from '../../../../support/ReadAloudServiceBuilder';
import { ReportedErrors } from '../../../../support/ReportedErrors';

/**
 * `ReadAloudService`: an error the page move of `narrationFollowCfi`
 * rejects with reaches Flutter as a `reportError` with its message and stack.
 */

const reported = new ReportedErrors();

/** Where a CFI leads: the first section, a collapsed range in the document. */
class FakeCollapsedCfiTarget implements FoliateCfiTarget {
    readonly index = 0;

    readonly anchor = (): Range => document.createRange();
}

/** The view of a book whose every CFI leads to the first section. */
class FakeResolvingView {
    readonly resolveCFI = jest.fn().mockReturnValue(new FakeCollapsedCfiTarget());
}

/** A bridge whose page move rejects with [error]. */
class FakeRejectingFollowReaderRepository {
    readonly view = new FakeResolvingView();

    readonly getAllLoadedContents = jest.fn().mockReturnValue([]);

    readonly isViewSettled = false;

    readonly followVoiceAsync: jest.Mock;

    readonly stopFollowingVoice = jest.fn();

    constructor(error: Error) {
        this.followVoiceAsync = jest.fn().mockRejectedValue(error);
    }
}

describe('ReadAloudService — errors the page follow rejects with', () => {
    beforeEach(() => {
        reported.install();
    });

    afterEach(() => {
        reported.uninstall();
    });

    it('narrationFollowCfi whose page move rejects: the rejection is reported', async () => {
        const error = new Error('page move failed');
        buildReadAloudService(reported.flutterChannelDataSource, new FakeRejectingFollowReaderRepository(error) as never);

        reported.flutterChannelDataSource.receive('narrationFollowCfi', { cfi: 'epubcfi(/6/4!/4/2/1:0)' });
        await reported.settleAsync();

        expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
    });
});
