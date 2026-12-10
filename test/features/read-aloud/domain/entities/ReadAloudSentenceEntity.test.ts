import { ReadAloudSentenceEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentenceEntity';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudSentenceEntity` (`src/features/read-aloud/domain/entities/ReadAloudSentenceEntity.ts`): one
 * sentence of a `readAloudSentences` or `readAloudSentenceBefore` reply.
 */

describe('ReadAloudSentenceEntity as sent to Flutter', () => {
    it('writes exactly the text and both positions', () => {
        const sentence = new ReadAloudSentenceEntity(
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
