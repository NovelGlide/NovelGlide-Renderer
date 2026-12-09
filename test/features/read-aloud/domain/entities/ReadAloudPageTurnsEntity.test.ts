import { ReadAloudPageTurnEntity } from '@src/features/read-aloud/domain/entities/ReadAloudPageTurnEntity';
import { ReadAloudPageTurnsEntity } from '@src/features/read-aloud/domain/entities/ReadAloudPageTurnsEntity';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudPageTurnsEntity` (`src/features/read-aloud/domain/entities/ReadAloudPageTurnsEntity.ts`): the
 * `readAloudPageTurns` message the renderer sends once it has measured a
 * highlighted sentence.
 *
 * A tag in a test name names the behaviour it pins:
 * - the message carries back the highlight's two positions, the length
 *   measured and each page turn, key for key as Dart reads them.
 */

describe('ReadAloudPageTurnsEntity as sent to Flutter', () => {
    it('writes exactly the wire object, each turn a plain object', () => {
        const message = new ReadAloudPageTurnsEntity(
            'epubcfi(/6/4!/4/2/1:0)',
            'epubcfi(/6/4!/4/2/1:11)',
            11,
            [
                new ReadAloudPageTurnEntity(4, 'epubcfi(/6/4!/4/2/1:4)'),
                new ReadAloudPageTurnEntity(8, 'epubcfi(/6/4!/4/2/1:8)'),
            ],
        );

        expect(readWireOf(message)).toStrictEqual({
            startCfi: 'epubcfi(/6/4!/4/2/1:0)',
            endCfi: 'epubcfi(/6/4!/4/2/1:11)',
            length: 11,
            turns: [
                { offset: 4, pageStartCfi: 'epubcfi(/6/4!/4/2/1:4)' },
                { offset: 8, pageStartCfi: 'epubcfi(/6/4!/4/2/1:8)' },
            ],
        });
    });

    it('writes nothing measured as a length of 0 and an empty list', () => {
        const message = new ReadAloudPageTurnsEntity('epubcfi(/6/4!/4/2/1:4)', 'epubcfi(/6/4!/4/2/1:4)', 0, []);

        expect(readWireOf(message)).toStrictEqual({
            startCfi: 'epubcfi(/6/4!/4/2/1:4)',
            endCfi: 'epubcfi(/6/4!/4/2/1:4)',
            length: 0,
            turns: [],
        });
    });
});

describe('ReadAloudPageTurnEntity as sent to Flutter', () => {
    it('writes exactly the offset and the position of the page\'s first character', () => {
        expect(readWireOf(new ReadAloudPageTurnEntity(2, 'epubcfi(/6/4!/4/2/1:6)'))).toStrictEqual({
            offset: 2,
            pageStartCfi: 'epubcfi(/6/4!/4/2/1:6)',
        });
    });
});
