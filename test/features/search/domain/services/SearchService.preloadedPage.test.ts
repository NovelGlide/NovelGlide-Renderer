import { Overlayer } from '@foliate/overlayer.js';

import { SearchHostRepositoryImpl } from '@src/features/search/data/repositories/SearchHostRepositoryImpl';
import { SearchService } from '@src/features/search/domain/services/SearchService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { SpyOverlayer } from '../../../../support/SpyOverlayer';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

/** foliate's renderer of a view that shows [_content]. */
class FakeRenderer {
    constructor(private readonly _content: FakeLoadedContent<SpyOverlayer>) {}

    getContents(): FakeLoadedContent<SpyOverlayer>[] {
        return [this._content];
    }
}

/** A view of section [index]; a match's CFI is `<section>/<name>`. */
class FakeSearchView {
    readonly overlayer = new SpyOverlayer();

    readonly content: FakeLoadedContent<SpyOverlayer>;

    readonly renderer: FakeRenderer;

    readonly search = jest.fn();

    readonly clearSearch = jest.fn();

    constructor(index: number) {
        this.content = new FakeLoadedContent(document.implementation.createHTMLDocument(''), index, this.overlayer);
        this.renderer = new FakeRenderer(this.content);
    }

    resolveNavigation(cfi: string): { index: number; anchor: (doc: Document) => string } | null {
        const section = Number(cfi.split('/')[0]);
        // The range foliate finds in a document, told by the document and the CFI.
        return Number.isNaN(section) ? null : { index: section, anchor: (doc) => `${cfi} in ${doc === this.content.doc}` };
    }
}

/** The matches foliate yields, as sections of hits. */
async function* yieldMatches(...cfis: string[]): AsyncGenerator<unknown> {
    yield { index: 4, subitems: cfis.map((cfi) => ({ cfi, excerpt: { pre: '', match: 'm', post: '' } })) };
    yield 'done';
}

/**
 * The search marks of an off-screen view a page of which is photographed: the
 * second layout of the section in viewport is marked as that one is, and a
 * neighbour is not, as foliate marks only the view the search ran in.
 */
describe('SearchService — a view off-screen', () => {
    let channel: FakeFlutterChannelDataSource;
    let reader: { view: FakeSearchView };
    let preloadedPage: FakeSearchView;
    let service: SearchService;

    async function searchAsync(...cfis: string[]): Promise<void> {
        reader.view.search.mockReturnValue(yieldMatches(...cfis));
        await service.searchInWholeBookAsync('m');
    }

    async function pickAsync(cfi: string): Promise<void> {
        channel.receive('setCurrentSearchResult', cfi);
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }

    function drawOnPreloadedPage(): void {
        service.drawOnPreloadedPage(preloadedPage as never);
    }

    function forgetCalls(): void {
        preloadedPage.overlayer.add.mockClear();
        preloadedPage.overlayer.remove.mockClear();
    }

    const outlineOf = (cfi: string): unknown[] => [`foliate-search:${cfi}`, `${cfi} in true`, { line: `${cfi} in true`, color: '#ff0000', drawShape: Overlayer.outline }];
    const fillOf = (cfi: string): unknown[] => [`foliate-search:${cfi}`, `${cfi} in true`, { fill: `${cfi} in true`, color: '#ffa500' }];

    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        channel = new FakeFlutterChannelDataSource();
        reader = { view: new FakeSearchView(4) };
        preloadedPage = new FakeSearchView(4);
        const textMarkColorRepository = buildTextMarkColorRepository();
        jest.spyOn(textMarkColorRepository, 'buildFillDrawFn')
            .mockImplementation((fill, color) => ({ fill, color }) as never);
        jest.spyOn(textMarkColorRepository, 'buildLineDrawFn')
            .mockImplementation((line, color, drawShape) => ({ line, color, drawShape }) as never);
        service = new SearchService(new SearchHostRepositoryImpl(channel), reader as never, textMarkColorRepository);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('of the section in viewport: its matches are outlined and the current one is filled', async () => {
        await searchAsync('4/a', '4/b', '5/c', 'nowhere');
        await pickAsync('4/b');

        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.add.mock.calls).toEqual([outlineOf('4/a'), fillOf('4/b')]);
    });

    it('in viewport, the match picked is filled, at once or when it is laid out, and the one before outlined again', async () => {
        const { overlayer } = reader.view;
        await pickAsync('4/a');
        await pickAsync('4/b');
        expect(overlayer.add.mock.calls).toEqual([fillOf('4/a'), outlineOf('4/a'), fillOf('4/b')]);

        overlayer.add.mockClear();
        jest.useFakeTimers();
        const resolveNavigation = jest.spyOn(reader.view, 'resolveNavigation').mockReturnValue(null);
        channel.receive('setCurrentSearchResult', '4/c');
        await jest.advanceTimersByTimeAsync(0);
        resolveNavigation.mockRestore();
        await jest.advanceTimersByTimeAsync(50);
        jest.useRealTimers();
        expect(overlayer.add.mock.calls).toEqual([fillOf('4/c')]);
    });

    it('is drawn once while nothing of the search changes', async () => {
        await searchAsync('4/a');

        drawOnPreloadedPage();
        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.add).toHaveBeenCalledTimes(1);
        expect(preloadedPage.overlayer.remove).not.toHaveBeenCalled();
    });

    it('is drawn again when another match becomes the current one', async () => {
        await searchAsync('4/a', '4/b');
        drawOnPreloadedPage();
        forgetCalls();
        await pickAsync('4/a');

        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.remove.mock.calls).toEqual([['foliate-search:4/a'], ['foliate-search:4/b']]);
        expect(preloadedPage.overlayer.add.mock.calls).toEqual([fillOf('4/a'), outlineOf('4/b')]);
    });

    it('is drawn again when the search has found more since', async () => {
        let goOn: () => void = () => undefined;
        const held = new Promise<void>((resolve) => { goOn = resolve; });
        reader.view.search.mockReturnValue((async function* () {
            yield { index: 4, subitems: [{ cfi: '4/a' }] };
            await held;
            yield { index: 4, subitems: [{ cfi: '4/b' }] };
        })());
        const searching = service.searchInWholeBookAsync('m');
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
        drawOnPreloadedPage();
        forgetCalls();

        goOn();
        await searching;
        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.add.mock.calls).toEqual([outlineOf('4/a'), outlineOf('4/b')]);
    });

    it('loses the marks of a search that was cleared', async () => {
        await searchAsync('4/a');
        drawOnPreloadedPage();
        forgetCalls();
        channel.receive('clearSearch', undefined);

        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.remove.mock.calls).toEqual([['foliate-search:4/a']]);
        expect(preloadedPage.overlayer.add).not.toHaveBeenCalled();
    });

    it('takes the marks of a new search in place of the last one\'s', async () => {
        await searchAsync('4/a');
        drawOnPreloadedPage();
        forgetCalls();
        await searchAsync('4/b');

        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.remove.mock.calls).toEqual([['foliate-search:4/a']]);
        expect(preloadedPage.overlayer.add.mock.calls).toEqual([outlineOf('4/b')]);
    });

    it('has no mark before the first search', () => {
        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.add).not.toHaveBeenCalled();
    });

    it('is out of date once a search is cleared, and Flutter is told', async () => {
        await searchAsync('4/a');
        channel.sendMock.mockClear();

        channel.receive('clearSearch', undefined);

        expect(channel.sendMock.mock.calls).toEqual([['pageMarksRepainted']]);
    });

    it('of a neighbour section has no mark, though the search matched there', async () => {
        await searchAsync('4/a', '5/c');
        preloadedPage = new FakeSearchView(5);

        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.add).not.toHaveBeenCalled();
    });

    it('has no mark once the reader is in another view than the search ran in', async () => {
        await searchAsync('4/a');
        reader.view = new FakeSearchView(4);

        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.add).not.toHaveBeenCalled();
    });

    it('has the matches picked in another view than the search ran in, as that one has', async () => {
        await searchAsync('4/a', '4/b', '4/c');
        reader.view = new FakeSearchView(4);
        await pickAsync('4/a');
        await pickAsync('4/b');

        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.add.mock.calls).toEqual([outlineOf('4/a'), fillOf('4/b')]);
    });

    it('has a match picked before its chapter was there, once it is marked', async () => {
        reader.view.content.overlayer = undefined;
        await pickAsync('4/a');
        reader.view.content.overlayer = reader.view.overlayer;
        await new Promise<void>((resolve) => { setTimeout(resolve, 60); });

        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.add.mock.calls).toEqual([fillOf('4/a')]);
    });

    it('whose overlayer foliate has not made yet is drawn the next time', async () => {
        await searchAsync('4/a');
        preloadedPage.content.overlayer = undefined;
        drawOnPreloadedPage();
        preloadedPage.content.overlayer = preloadedPage.overlayer;

        drawOnPreloadedPage();

        expect(preloadedPage.overlayer.add.mock.calls).toEqual([outlineOf('4/a')]);
    });
});
