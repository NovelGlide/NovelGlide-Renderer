import { ReadingPositionNavigationLandedDto } from '@src/features/reading-position/data/data_transfer_objects/ReadingPositionNavigationLandedDto';
import { readWireOf } from '../../../../support/WireJson';

/** `ReadingPositionNavigationLandedDto` (`src/features/reading-position/data/data_transfer_objects/ReadingPositionNavigationLandedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('ReadingPositionNavigationLandedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new ReadingPositionNavigationLandedDto('epubcfi(/6/2)'))).toEqual({ cfi: 'epubcfi(/6/2)' });
    });
});
