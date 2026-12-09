import { ReadAloudSentencesFailedEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentencesFailedEntity';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudSentencesFailedEntity` (`src/features/read-aloud/domain/entities/ReadAloudSentencesFailedEntity.ts`):
 * the `readAloudSentencesFailed` reply both requests share.
 */

describe('ReadAloudSentencesFailedEntity as sent to Flutter', () => {
    it('writes exactly the request id', () => {
        expect(readWireOf(new ReadAloudSentencesFailedEntity('r-4'))).toStrictEqual({ requestId: 'r-4' });
    });
});
