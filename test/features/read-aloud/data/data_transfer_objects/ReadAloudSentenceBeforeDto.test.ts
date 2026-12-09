import { ReadAloudSentenceBeforeDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudSentenceBeforeDto';
import { ReadAloudSentenceDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudSentenceDto';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudSentenceBeforeDto` (`src/features/read-aloud/data/data_transfer_objects/ReadAloudSentenceBeforeDto.ts`):
 * the `readAloudSentenceBefore` reply.
 */

describe('ReadAloudSentenceBeforeDto as sent to Flutter', () => {
    it('writes exactly the wire object, the sentence a plain object', () => {
        const reply = new ReadAloudSentenceBeforeDto(
            'r-2',
            new ReadAloudSentenceDto('他問。', 'epubcfi(/6/4!/4/2/1:0)', 'epubcfi(/6/4!/4/2/1:3)'),
            true,
        );

        expect(readWireOf(reply)).toStrictEqual({
            requestId: 'r-2',
            sentence: { text: '他問。', startCfi: 'epubcfi(/6/4!/4/2/1:0)', endCfi: 'epubcfi(/6/4!/4/2/1:3)' },
            isSectionStart: true,
        });
    });

    it('writes no sentence as an explicit null', () => {
        expect(readWireOf(new ReadAloudSentenceBeforeDto('r-3', null, false))).toStrictEqual({
            requestId: 'r-3',
            sentence: null,
            isSectionStart: false,
        });
    });
});
