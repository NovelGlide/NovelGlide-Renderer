import { SearchHostRepositoryImpl } from '@src/features/search/data/repositories/SearchHostRepositoryImpl';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';

/** `SearchHostRepositoryImpl`: each route Flutter sends reaches the listener it was registered for. */
describe('SearchHostRepositoryImpl', () => {
    let channel: FakeFlutterChannelDataSource;
    let repository: SearchHostRepositoryImpl;

    beforeEach(() => {
        channel = new FakeFlutterChannelDataSource();
        repository = new SearchHostRepositoryImpl(channel);
    });

    it('searchInWholeBook hands the listener the query', () => {
        const onSearch = jest.fn(async () => undefined);
        repository.listenSearchInWholeBook(onSearch);

        channel.receive('searchInWholeBook', '月');

        expect(onSearch).toHaveBeenCalledWith('月');
    });

    it('a malformed searchInWholeBook searches nothing and tells Flutter, which waits, that the search failed', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const onSearch = jest.fn(async () => undefined);
        repository.listenSearchInWholeBook(onSearch);

        channel.receive('searchInWholeBook', { query: '月' });

        expect(onSearch).not.toHaveBeenCalled();
        expect(channel.sendMock.mock.calls).toEqual([['searchFailed']]);
        expect(warn.mock.calls).toEqual([['searchInWholeBook: malformed payload']]);
        warn.mockRestore();
    });

    it('setCurrentSearchResult hands the listener the CFI, and drops a malformed one with a warning', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const onCurrent = jest.fn(async () => undefined);
        repository.listenCurrentSearchResult(onCurrent);

        channel.receive('setCurrentSearchResult', 'epubcfi(/6/4)');
        channel.receive('setCurrentSearchResult', null);

        expect(onCurrent.mock.calls).toEqual([['epubcfi(/6/4)']]);
        expect(channel.sendMock).not.toHaveBeenCalled();
        expect(warn.mock.calls).toEqual([['setCurrentSearchResult: malformed payload']]);
        warn.mockRestore();
    });

    it('clearSearch calls the listener once', () => {
        const onClear = jest.fn();
        repository.listenClearSearch(onClear);

        channel.receive('clearSearch', undefined);

        expect(onClear).toHaveBeenCalledTimes(1);
    });
});
