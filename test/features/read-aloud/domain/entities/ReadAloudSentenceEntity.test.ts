import { ReadAloudSentenceEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentenceEntity';
import { ReadingAidReadingEntity } from '@src/features/reading-aid/domain/entities/ReadingAidReadingEntity';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudSentenceEntity` (`src/features/read-aloud/domain/entities/ReadAloudSentenceEntity.ts`): one
 * sentence of a `readAloudSentences` or `readAloudSentenceBefore` reply.
 */

describe('ReadAloudSentenceEntity as sent to Flutter', () => {
    it('writes exactly the text, both positions and the readings', () => {
        const sentence = new ReadAloudSentenceEntity(
            '他問。',
            'epubcfi(/6/4!/4/2/1:0)',
            'epubcfi(/6/4!/4/2/1:3)',
        ).replaceReadings([new ReadingAidReadingEntity(1, 1, 'wen4', true)]);

        expect(readWireOf(sentence)).toStrictEqual({
            text: '他問。',
            startCfi: 'epubcfi(/6/4!/4/2/1:0)',
            endCfi: 'epubcfi(/6/4!/4/2/1:3)',
            readings: [{ start: 1, length: 1, reading: 'wen4', isFromBook: true }],
        });
    });
});
