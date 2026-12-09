import { ReadAloudSentenceDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudSentenceDto';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudSentenceDto` (`src/features/read-aloud/data/data_transfer_objects/ReadAloudSentenceDto.ts`): one
 * sentence of a `readAloudSentences` or `readAloudSentenceBefore` reply.
 */

describe('ReadAloudSentenceDto as sent to Flutter', () => {
    it('writes exactly the text and both positions', () => {
        const sentence = new ReadAloudSentenceDto(
            '他問。',
            'epubcfi(/6/4!/4/2/1:0)',
            'epubcfi(/6/4!/4/2/1:3)',
        );

        expect(readWireOf(sentence)).toStrictEqual({
            text: '他問。',
            startCfi: 'epubcfi(/6/4!/4/2/1:0)',
            endCfi: 'epubcfi(/6/4!/4/2/1:3)',
        });
    });
});
