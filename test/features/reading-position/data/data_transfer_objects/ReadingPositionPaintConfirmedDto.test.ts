import { ReadingPositionPaintConfirmedDto } from '@src/features/reading-position/data/data_transfer_objects/ReadingPositionPaintConfirmedDto';
import { readWireOf } from '../../../../support/WireJson';

/** `ReadingPositionPaintConfirmedDto` (`src/features/reading-position/data/data_transfer_objects/ReadingPositionPaintConfirmedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('ReadingPositionPaintConfirmedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new ReadingPositionPaintConfirmedDto('epubcfi(/6/2)'))).toEqual({ cfi: 'epubcfi(/6/2)' });
    });
});
