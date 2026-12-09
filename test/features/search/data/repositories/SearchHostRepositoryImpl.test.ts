import { SearchHostRepositoryImpl } from '@src/features/search/data/repositories/SearchHostRepositoryImpl';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';

/** `SearchHostRepositoryImpl`: each route Flutter sends reaches the listener it was registered for. */
describe('SearchHostRepositoryImpl', () => {
    let channel: FakeFlutterChannelDataSource;
    let repository: SearchHostRepositoryImpl;

    beforeEach(() => {
        channel = new FakeFlutterChannelDataSource();
        repository = new SearchHostRepositoryImpl({ flutterChannelDataSource: channel });
    });

    it('searchInWholeBook hands the listener the query', () => {
        const onSearch = jest.fn(async () => undefined);
        repository.listenSearchInWholeBook(onSearch);

        channel.receive('searchInWholeBook', '月');

        expect(onSearch).toHaveBeenCalledWith('月');
    });

    it('clearSearch calls the listener once', () => {
        const onClear = jest.fn();
        repository.listenClearSearch(onClear);

        channel.receive('clearSearch', undefined);

        expect(onClear).toHaveBeenCalledTimes(1);
    });
});
