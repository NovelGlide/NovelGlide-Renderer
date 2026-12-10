import { SearchResultDto } from '@src/features/search/data/data_transfer_objects/SearchResultDto';
import { readWireOf } from '../../../../support/WireJson';

/** `SearchResultDto` (`src/features/search/data/data_transfer_objects/SearchResultDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('SearchResultDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new SearchResultDto('epubcfi(/6/2)', 'an excerpt'))).toEqual({ cfi: 'epubcfi(/6/2)', excerpt: 'an excerpt' });
    });
});
