import { ReadAloudSentenceDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudSentenceDto';
import { ReadAloudSentencesDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudSentencesDto';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudSentencesDto` (`src/features/read-aloud/data/data_transfer_objects/ReadAloudSentencesDto.ts`): the
 * `readAloudSentences` reply.
 */

describe('ReadAloudSentencesDto as sent to Flutter', () => {
    it('writes exactly the wire object, each sentence a plain object', () => {
        const reply = new ReadAloudSentencesDto(
            'r-1',
            [
                new ReadAloudSentenceDto('他問。', 'epubcfi(/6/4!/4/2/1:0)', 'epubcfi(/6/4!/4/2/1:3)'),
                new ReadAloudSentenceDto('我說。', 'epubcfi(/6/4!/4/2/1:3)', 'epubcfi(/6/4!/4/2/1:6)'),
            ],
            2,
            false,
            true,
        );

        expect(readWireOf(reply)).toStrictEqual({
            requestId: 'r-1',
            sentences: [
                { text: '他問。', startCfi: 'epubcfi(/6/4!/4/2/1:0)', endCfi: 'epubcfi(/6/4!/4/2/1:3)' },
                { text: '我說。', startCfi: 'epubcfi(/6/4!/4/2/1:3)', endCfi: 'epubcfi(/6/4!/4/2/1:6)' },
            ],
            readFromOffset: 2,
            isSectionStart: false,
            isSectionEnd: true,
        });
    });

    it('writes an empty window as an empty list', () => {
        expect(readWireOf(new ReadAloudSentencesDto('r-9', [], 0, false, true))).toStrictEqual({
            requestId: 'r-9',
            sentences: [],
            readFromOffset: 0,
            isSectionStart: false,
            isSectionEnd: true,
        });
    });
});
