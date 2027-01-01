import { ReadAloudSentenceBeforeEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentenceBeforeEntity';
import { ReadAloudSentenceEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentenceEntity';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudSentenceBeforeEntity` (`src/features/read-aloud/domain/entities/ReadAloudSentenceBeforeEntity.ts`):
 * the `readAloudSentenceBefore` reply.
 */

describe('ReadAloudSentenceBeforeEntity as sent to Flutter', () => {
    it('writes exactly the wire object, the sentence a plain object', () => {
        const reply = new ReadAloudSentenceBeforeEntity(
            'r-2',
            new ReadAloudSentenceEntity('他問。', 'epubcfi(/6/4!/4/2/1:0)', 'epubcfi(/6/4!/4/2/1:3)'),
            true,
        );

        expect(readWireOf(reply)).toStrictEqual({
            requestId: 'r-2',
            sentence: { text: '他問。', startCfi: 'epubcfi(/6/4!/4/2/1:0)', endCfi: 'epubcfi(/6/4!/4/2/1:3)', readings: [] },
            isSectionStart: true,
        });
    });

    it('writes no sentence as an explicit null', () => {
        expect(readWireOf(new ReadAloudSentenceBeforeEntity('r-3', null, false))).toStrictEqual({
            requestId: 'r-3',
            sentence: null,
            isSectionStart: false,
        });
    });
});
