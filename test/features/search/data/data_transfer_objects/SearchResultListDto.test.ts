import { SearchResultListDto } from '@src/features/search/data/data_transfer_objects/SearchResultListDto';
import { SearchResultDto } from '@src/features/search/data/data_transfer_objects/SearchResultDto';
import { readWireOf } from '../../../../support/WireJson';

/** `SearchResultListDto` (`src/features/search/data/data_transfer_objects/SearchResultListDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('SearchResultListDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new SearchResultListDto([new SearchResultDto('epubcfi(/6/2)', 'x')]))).toEqual({ searchResultList: [{ cfi: 'epubcfi(/6/2)', excerpt: 'x' }] });
    });
});
