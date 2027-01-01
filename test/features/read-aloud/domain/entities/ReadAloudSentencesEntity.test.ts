import { ReadAloudSentenceEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentenceEntity';
import { ReadAloudSentencesEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentencesEntity';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudSentencesEntity` (`src/features/read-aloud/domain/entities/ReadAloudSentencesEntity.ts`): the
 * `readAloudSentences` reply.
 */

describe('ReadAloudSentencesEntity as sent to Flutter', () => {
    it('writes exactly the wire object, each sentence a plain object', () => {
        const reply = new ReadAloudSentencesEntity(
            'r-1',
            [
                new ReadAloudSentenceEntity('他問。', 'epubcfi(/6/4!/4/2/1:0)', 'epubcfi(/6/4!/4/2/1:3)'),
                new ReadAloudSentenceEntity('我說。', 'epubcfi(/6/4!/4/2/1:3)', 'epubcfi(/6/4!/4/2/1:6)'),
            ],
            2,
            false,
            true,
        );

        expect(readWireOf(reply)).toStrictEqual({
            requestId: 'r-1',
            sentences: [
                { text: '他問。', startCfi: 'epubcfi(/6/4!/4/2/1:0)', endCfi: 'epubcfi(/6/4!/4/2/1:3)', readings: [] },
                { text: '我說。', startCfi: 'epubcfi(/6/4!/4/2/1:3)', endCfi: 'epubcfi(/6/4!/4/2/1:6)', readings: [] },
            ],
            readFromOffset: 2,
            isSectionStart: false,
            isSectionEnd: true,
        });
    });

    it('writes an empty window as an empty list', () => {
        expect(readWireOf(new ReadAloudSentencesEntity('r-9', [], 0, false, true))).toStrictEqual({
            requestId: 'r-9',
            sentences: [],
            readFromOffset: 0,
            isSectionStart: false,
            isSectionEnd: true,
        });
    });
});
