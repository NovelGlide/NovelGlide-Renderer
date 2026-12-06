import { HighlightTextSelectedDto } from '@src/highlight/dto/HighlightTextSelectedDto';
import { readWireOf } from '../../support/WireJson';

/** `HighlightTextSelectedDto` (`src/highlight/dto/HighlightTextSelectedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('HighlightTextSelectedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new HighlightTextSelectedDto('epubcfi(/6/2)', 'epubcfi(/6/4)', 'text'))).toEqual({ startCfi: 'epubcfi(/6/2)', endCfi: 'epubcfi(/6/4)', text: 'text' });
    });
});
