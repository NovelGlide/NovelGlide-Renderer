import { ReadingPositionWritingModeDto } from '@src/features/reading-position/data/data_transfer_objects/ReadingPositionWritingModeDto';
import { readWireOf } from '../../../../support/WireJson';

/** `ReadingPositionWritingModeDto` (`src/features/reading-position/data/data_transfer_objects/ReadingPositionWritingModeDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('ReadingPositionWritingModeDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new ReadingPositionWritingModeDto(true))).toEqual({ isVerticalRl: true });
    });
});
