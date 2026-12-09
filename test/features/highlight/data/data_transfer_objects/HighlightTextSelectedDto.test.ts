import { HighlightTextSelectedDto } from '@src/features/highlight/data/data_transfer_objects/HighlightTextSelectedDto';
import { readWireOf } from '../../../../support/WireJson';

/** `HighlightTextSelectedDto` (`src/features/highlight/data/data_transfer_objects/HighlightTextSelectedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('HighlightTextSelectedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new HighlightTextSelectedDto('epubcfi(/6/2)', 'epubcfi(/6/4)', 'text'))).toEqual({ startCfi: 'epubcfi(/6/2)', endCfi: 'epubcfi(/6/4)', text: 'text' });
    });
});
