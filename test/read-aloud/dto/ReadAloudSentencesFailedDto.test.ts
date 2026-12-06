import { ReadAloudSentencesFailedDto } from '@src/read-aloud/dto/ReadAloudSentencesFailedDto';
import { readWireOf } from '../../support/WireJson';

/**
 * `ReadAloudSentencesFailedDto` (`src/read-aloud/dto/ReadAloudSentencesFailedDto.ts`):
 * the `readAloudSentencesFailed` reply both requests share.
 */

describe('ReadAloudSentencesFailedDto as sent to Flutter', () => {
    it('writes exactly the request id', () => {
        expect(readWireOf(new ReadAloudSentencesFailedDto('r-4'))).toStrictEqual({ requestId: 'r-4' });
    });
});
