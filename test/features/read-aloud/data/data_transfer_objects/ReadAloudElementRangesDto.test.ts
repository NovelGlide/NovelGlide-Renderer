import { ReadAloudElementRangeDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudElementRangeDto';
import { ReadAloudElementRangesDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudElementRangesDto';
import { ReadAloudOffsetInRangeDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudOffsetInRangeDto';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudElementRangesDto` and `ReadAloudOffsetInRangeDto`
 * (`src/read-aloud/dto/`): the `readAloudElementRanges` and
 * `readAloudOffsetInRange` replies.
 */

describe('ReadAloudElementRangesDto as sent to Flutter', () => {
    it('writes exactly the wire object, each range a plain object and a missing one an explicit null', () => {
        const reply = new ReadAloudElementRangesDto('r-1', [
            new ReadAloudElementRangeDto('s1', 'epubcfi(/6/4!/4/2/1:0)', 'epubcfi(/6/4!/4/2/1:9)', 9),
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

describe('ReadAloudOffsetInRangeDto as sent to Flutter', () => {
    it('writes exactly the wire object', () => {
        expect(readWireOf(new ReadAloudOffsetInRangeDto('r-2', 4))).toStrictEqual({ requestId: 'r-2', offset: 4 });
    });
});
