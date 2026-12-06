import { ReadingPositionWritingModeDto } from '@src/reading-position/dto/ReadingPositionWritingModeDto';
import { readWireOf } from '../../support/WireJson';

/** `ReadingPositionWritingModeDto` (`src/reading-position/dto/ReadingPositionWritingModeDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('ReadingPositionWritingModeDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new ReadingPositionWritingModeDto(true))).toEqual({ isVerticalRl: true });
    });
});
