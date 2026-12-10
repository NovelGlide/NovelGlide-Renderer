import { ReadAloudElementRangeEntity } from '@src/features/read-aloud/domain/entities/ReadAloudElementRangeEntity';
import { ReadAloudElementRangesEntity } from '@src/features/read-aloud/domain/entities/ReadAloudElementRangesEntity';
import { ReadAloudOffsetInRangeEntity } from '@src/features/read-aloud/domain/entities/ReadAloudOffsetInRangeEntity';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudElementRangesEntity` and `ReadAloudOffsetInRangeEntity`
 * (`src/read-aloud/dto/`): the `readAloudElementRanges` and
 * `readAloudOffsetInRange` replies.
 */

describe('ReadAloudElementRangesEntity as sent to Flutter', () => {
    it('writes exactly the wire object, each range a plain object and a missing one an explicit null', () => {
        const reply = new ReadAloudElementRangesEntity('r-1', [
            new ReadAloudElementRangeEntity('s1', 'epubcfi(/6/4!/4/2/1:0)', 'epubcfi(/6/4!/4/2/1:9)', 9),
            null,
        ]);

        expect(readWireOf(reply)).toStrictEqual({
            requestId: 'r-1',
            ranges: [
                {
                    elementId: 's1',
                    startCfi: 'epubcfi(/6/4!/4/2/1:0)',
                    endCfi: 'epubcfi(/6/4!/4/2/1:9)',
                    length: 9,
                },
                null,
            ],
        });
    });
});

describe('ReadAloudOffsetInRangeEntity as sent to Flutter', () => {
    it('writes exactly the wire object', () => {
        expect(readWireOf(new ReadAloudOffsetInRangeEntity('r-2', 4))).toStrictEqual({ requestId: 'r-2', offset: 4 });
    });
});
