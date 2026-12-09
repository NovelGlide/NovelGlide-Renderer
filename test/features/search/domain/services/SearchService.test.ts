import { SearchHostRepositoryImpl } from '@src/features/search/data/repositories/SearchHostRepositoryImpl';
import { Overlayer } from '@foliate/overlayer.js';

import { SearchService } from '@src/features/search/domain/services/SearchService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const mockSend = flutterChannelDataSource.sendMock;

/** foliate's renderer of the open book, which shows no section. */
class FakeRenderer {
    readonly getContents = jest.fn().mockReturnValue([]);
}

/** foliate's view, which runs the search and navigates to a result. */
class FakeView {
    readonly search = jest.fn();

    readonly clearSearch = jest.fn();

    readonly resolveNavigation = jest.fn();

    readonly renderer = new FakeRenderer();
}

/** The bridge that holds the open book's view. */
class FakeFoliateReaderRepository {
    readonly view = new FakeView();
}

describe('SearchService', () => {
    let foliateReaderRepository: FakeFoliateReaderRepository;

    beforeEach(() => {
        jest.clearAllMocks();
        foliateReaderRepository = new FakeFoliateReaderRepository();
    });

    describe('constructor', () => {
        it('should register searchInWholeBook, clearSearch, and setCurrentSearchResult routes', () => {
            new SearchService({ searchHostRepository: new SearchHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never });

            expect(flutterChannelDataSource.registerMock).toHaveBeenCalledWith(
                'searchInWholeBook',
                expect.any(Function),
            );
            expect(flutterChannelDataSource.registerMock).toHaveBeenCalledWith(
                'clearSearch',
                expect.any(Function),
            );
            expect(flutterChannelDataSource.registerMock).toHaveBeenCalledWith(
                'setCurrentSearchResult',
                expect.any(Function),
            );
        });
    });

    describe('searchInWholeBook', () => {
        it('should search all sections and send flattened results', async () => {
            const mockSearchResults = (async function* () {
                yield {
                    index: 0,
                    subitems: [
                        { cfi: 'cfi1', excerpt: { pre: '', match: 'a', post: '' } },
                    ],
                };
                yield {
                    index: 1,
                    subitems: [
                        { cfi: 'cfi2', excerpt: { pre: '', match: 'b', post: '' } },
                    ],
                };
                yield 'done';
            })();

            foliateReaderRepository.view.search.mockReturnValue(mockSearchResults);

            const service = new SearchService({ searchHostRepository: new SearchHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never });
            await service.searchInWholeBookAsync('query');

            expect(mockSend).toHaveBeenCalledWith('setSearchResultList', {
                searchResultList: [
                    { cfi: 'cfi1', excerpt: 'a' },
                    { cfi: 'cfi2', excerpt: 'b' },
                ],
            });
        });

        it('asks foliate for the query it was given', async () => {
            foliateReaderRepository.view.search.mockReturnValue((async function* () { yield 'done'; })());

            await new SearchService({ searchHostRepository: new SearchHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never }).searchInWholeBookAsync('鯨');

            expect(foliateReaderRepository.view.search).toHaveBeenCalledWith({ query: '鯨' });
        });

        it('keeps only section hits: skips progress reports and non-objects, '
            + 'gives a hit with no excerpt an empty one, and stops at done', async () => {
            foliateReaderRepository.view.search.mockReturnValue((async function* () {
                yield { progress: 0.5 };
                yield 7;
                yield { index: 2, subitems: null };
                yield { index: 3, subitems: [{ cfi: 'bare' }] };
                yield 'done';
                yield { index: 4, subitems: [{ cfi: 'after-done', excerpt: { pre: '', match: 'x', post: '' } }] };
            })());

            await new SearchService({ searchHostRepository: new SearchHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never }).searchInWholeBookAsync('query');

            expect(mockSend.mock.calls).toEqual([
                ['setSearchResultList', { searchResultList: [{ cfi: 'bare', excerpt: '' }] }],
            ]);
        });

        it('drops the rest of a search a newer one replaced mid-way', async () => {
            let releaseOld!: () => void;
            const oldMayGoOn = new Promise<void>((resolve) => { releaseOld = resolve; });
            foliateReaderRepository.view.search
                .mockReturnValueOnce((async function* () {
                    await oldMayGoOn;
                    yield { index: 0, subitems: [{ cfi: 'old', excerpt: { pre: '', match: 'o', post: '' } }] };
                    yield 'done';
                })())
                .mockReturnValueOnce((async function* () { yield 'done'; })());

            const service = new SearchService({ searchHostRepository: new SearchHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never });
            const stale = service.searchInWholeBookAsync('old');
            await service.searchInWholeBookAsync('new');
            releaseOld();
            await stale;

            expect(mockSend.mock.calls).toEqual([['setSearchResultList', { searchResultList: [] }]]);
        });

        describe('a search that throws partway (gotcha #37)', () => {
            /** foliate's search generator: one section's hits, then [error]. */
            function searchThatThrows(error: unknown) {
                return (async function* () {
                    yield { index: 0, subitems: [{ cfi: 'cfi1', excerpt: { pre: '', match: 'a', post: '' } }] };
                    throw error;
                })();
            }

            let consoleError: jest.SpyInstance;

            beforeEach(() => {
                consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
            });

            afterEach(() => {
                consoleError.mockRestore();
            });

            it('tells Flutter the search failed, sends no partial results, and logs the cause', async () => {
                const cause = new TypeError('Load failed');
                foliateReaderRepository.view.search.mockReturnValue(searchThatThrows(cause));

                const service = new SearchService({ searchHostRepository: new SearchHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never });
                await expect(service.searchInWholeBookAsync('query')).resolves.toBeUndefined();

                expect(mockSend.mock.calls).toEqual([['searchFailed']]);
                expect(consoleError).toHaveBeenCalledWith('[SearchService] whole-book search failed:', cause);
            });

            it('says nothing for a search a newer one has replaced', async () => {
                let failSearch!: (error: unknown) => void;
                const pending = new Promise<never>((_resolve, reject) => { failSearch = reject; });
                foliateReaderRepository.view.search
                    .mockReturnValueOnce((async function* () { await pending; })())
                    .mockReturnValueOnce((async function* () { yield 'done'; })());

                const service = new SearchService({ searchHostRepository: new SearchHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never });
                const stale = service.searchInWholeBookAsync('old');
                await service.searchInWholeBookAsync('new');
                failSearch(new TypeError('Load failed'));
                await stale;

                expect(mockSend.mock.calls).toEqual([['setSearchResultList', { searchResultList: [] }]]);
                expect(consoleError).not.toHaveBeenCalled();
            });
        });
    });

    describe('setCurrentSearchResult, when the section is not laid out yet', () => {
        const CFI = 'epubcfi(/6/4!/4/2/1:0)';
        const KEY = `foliate-search:${CFI}`;
        const ANCHOR = {};

        /** The overlayer of a section the search marks are drawn on. */
        class FakeOverlayer {
            readonly remove = jest.fn();

            readonly add = jest.fn();
        }

        let overlayer: FakeOverlayer;

        /** Has the view show a section whose overlayer is ready, and resolve the CFI to it. */
        function layOutSection(): void {
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([{ index: 0, overlayer, doc: null }]);
            foliateReaderRepository.view.resolveNavigation.mockReturnValue({ index: 0, anchor: ANCHOR });
        }

        beforeEach(() => {
            jest.useFakeTimers();
            jest.spyOn(console, 'log').mockImplementation(() => undefined);
            overlayer = new FakeOverlayer();
        });

        afterEach(() => {
            jest.useRealTimers();
            jest.restoreAllMocks();
        });

        it('a section that is laid out is marked at once, and nothing tries again later', async () => {
            layOutSection();

            await new SearchService({ searchHostRepository: new SearchHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never }).setCurrentSearchResultAsync(CFI);
            jest.advanceTimersByTime(10_000);

            expect(overlayer.add.mock.calls).toEqual([[KEY, ANCHOR, Overlayer.highlight, { color: 'orange' }]]);
            expect(foliateReaderRepository.view.resolveNavigation).toHaveBeenCalledTimes(1);
        });

        it('a section that is laid out a little later is marked then, and no try follows', async () => {
            foliateReaderRepository.view.resolveNavigation.mockReturnValue(null);
            const service = new SearchService({ searchHostRepository: new SearchHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never });

            await service.setCurrentSearchResultAsync(CFI);
            jest.advanceTimersByTime(50);
            expect(overlayer.add).not.toHaveBeenCalled();

            layOutSection();
            jest.advanceTimersByTime(100);
            expect(overlayer.add.mock.calls).toEqual([[KEY, ANCHOR, Overlayer.highlight, { color: 'orange' }]]);

            jest.advanceTimersByTime(10_000);
            expect(overlayer.add).toHaveBeenCalledTimes(1);
            expect(foliateReaderRepository.view.resolveNavigation).toHaveBeenCalledTimes(3);
        });

        it('a section that never lays out is tried again ten times and then given up on', async () => {
            foliateReaderRepository.view.resolveNavigation.mockReturnValue(null);

            await new SearchService({ searchHostRepository: new SearchHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never }).setCurrentSearchResultAsync(CFI);
            jest.advanceTimersByTime(100_000);

            // The first try, then ten retries.
            expect(foliateReaderRepository.view.resolveNavigation).toHaveBeenCalledTimes(11);
            expect(overlayer.add).not.toHaveBeenCalled();
        });
    });
});
