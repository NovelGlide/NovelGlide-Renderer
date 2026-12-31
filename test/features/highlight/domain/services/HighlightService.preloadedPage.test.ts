import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';
import { FakeCfiReaderRepository } from '../../../../support/FakeCfiReaderRepository';
import { HighlightDocumentRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
import { HighlightHostRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightHostRepositoryImpl';
import { HighlightService } from '@src/features/highlight/domain/services/HighlightService';
import { FakeAnnotationReaderRepository, FakeAnnotationView } from '../../../../support/FakeAnnotationView';
import { FakeLookupState } from '../../../../support/FakeLookupState';
import { FakeTextMarkService } from '../../../../support/FakeTextMarkService';
import { HeldPromise } from '../../../../support/HeldPromise';
import { ReportedErrors } from '../../../../support/ReportedErrors';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

/**
 * The highlights of an off-screen view a page of which is photographed: a
 * change is drawn in the view in viewport alone, so an off-screen view is
 * brought up to date before it is seen, whether in a picture or in viewport.
 */

/** The `loadHighlights` item of the highlight [id] in section [section]. */
class DartHighlight {
    readonly cfi: string;

    readonly endCfi: string;

    readonly style = 'highlight';

    constructor(readonly id: string, section: number, readonly color: string = '#ffeb3b') {
        this.cfi = `section-${section}/${id}`;
        this.endCfi = `${this.cfi}/end`;
    }
}

/** A view that holds section [section], where a highlight's CFI names its section. */
function makeViewOf(section: number): FakeAnnotationView {
    const view = new FakeAnnotationView();
    view.renderer.getContents.mockReturnValue([{ index: section }]);
    view.resolveNavigation.mockImplementation((cfi: string) => {
        const match = /^section-(\d+)/.exec(cfi);
        return match === null ? null : { index: Number(match[1]) };
    });
    return view;
}

describe('HighlightService — a view off-screen', () => {
    const reported = new ReportedErrors();
    const inFour = new DartHighlight('a', 4);
    const alsoInFour = new DartHighlight('b', 4);
    const inFive = new DartHighlight('c', 5);
    let shown: FakeAnnotationView;
    let preloadedPage: FakeAnnotationView;
    let service: HighlightService;

    function receive(route: string, data: unknown): void {
        reported.flutterChannelDataSource.receive(route, data);
    }

    /** The CFIs [view] was asked to draw, in order, since the spy was last cleared. */
    function listDrawn(view: FakeAnnotationView): string[] {
        return view.addAnnotation.mock.calls.map(([{ value }]) => value);
    }

    /** The CFIs [view] was asked to erase, in order, since the spy was last cleared. */
    function listErased(view: FakeAnnotationView): string[] {
        return view.deleteAnnotation.mock.calls.map(([{ value }]) => value);
    }

    function clearCalls(view: FakeAnnotationView): void {
        view.addAnnotation.mockClear();
        view.deleteAnnotation.mockClear();
    }

    async function drawOnPreloadedPageAsync(): Promise<void> {
        await service.drawOnPreloadedPageAsync(preloadedPage as never);
    }

    beforeEach(() => {
        reported.install();
        shown = makeViewOf(4);
        preloadedPage = makeViewOf(4);
        service = new HighlightService(new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()), new HighlightHostRepositoryImpl(reported.flutterChannelDataSource), new FakeAnnotationReaderRepository(shown) as any, new FakeLookupState() as any, new FakeTextMarkService());
        receive('loadHighlights', { highlights: [inFour, inFive, alsoInFour] });
    });

    afterEach(() => {
        reported.uninstall();
    });

    it('is given the highlights of its own section, each once however often it is photographed', async () => {
        await drawOnPreloadedPageAsync();
        await drawOnPreloadedPageAsync();

        expect(listDrawn(preloadedPage)).toEqual([inFour.cfi, alsoInFour.cfi]);
        expect(listErased(preloadedPage)).toEqual([]);
    });

    it('a highlight whose place is gone from the book is drawn in none', async () => {
        receive('addHighlight', { ...inFour, id: 'lost', cfi: 'nowhere' });

        await drawOnPreloadedPageAsync();

        expect(listDrawn(preloadedPage)).toEqual([inFour.cfi, alsoInFour.cfi]);
    });

    it('settles once every highlight is drawn', async () => {
        const drawing = new HeldPromise();
        preloadedPage.addAnnotation.mockReturnValueOnce(drawing.promise);
        const onDrawn = jest.fn();

        const done = drawOnPreloadedPageAsync().then(onDrawn);
        await reported.settleAsync();
        expect(onDrawn).not.toHaveBeenCalled();

        drawing.release();
        await done;
        expect(onDrawn).toHaveBeenCalledTimes(1);
    });

    it('a highlight removed, recoloured or added since is brought up to date, and the rest stay as they are', async () => {
        const third = new DartHighlight('d', 4);
        receive('addHighlight', third);
        await drawOnPreloadedPageAsync();
        clearCalls(preloadedPage);

        receive('removeHighlight', { id: inFour.id });
        receive('updateHighlight', { ...alsoInFour, color: '#ff0000' });
        const added = new DartHighlight('e', 4);
        receive('addHighlight', added);
        await drawOnPreloadedPageAsync();

        expect(listErased(preloadedPage)).toEqual([inFour.cfi, alsoInFour.cfi]);
        expect(listDrawn(preloadedPage)).toEqual([alsoInFour.cfi, added.cfi]);
    });

    it('a highlight that cannot be drawn is reported, and the page is still shown', async () => {
        const error = new Error('no range');
        preloadedPage.addAnnotation.mockRejectedValueOnce(error);

        await drawOnPreloadedPageAsync();
        await reported.settleAsync();

        expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
    });

    it('answers how a highlight is drawn, which foliate asks of the view, once per view', async () => {
        const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
        await drawOnPreloadedPageAsync();
        await drawOnPreloadedPageAsync();
        const draw = jest.fn();

        preloadedPage.dispatchEvent(new CustomEvent('draw-annotation', {
            detail: { draw, annotation: { value: inFour.cfi }, doc: null, range: null },
        }));

        expect(draw).toHaveBeenCalledTimes(1);
        expect(log).toHaveBeenCalledWith('[Highlight] attachToView');
    });

    describe('brought into viewport', () => {
        it('loses a highlight removed while it was off-screen', async () => {
            await drawOnPreloadedPageAsync();
            clearCalls(preloadedPage);
            receive('removeHighlight', { id: inFour.id });

            service.attachToView(preloadedPage as never);

            expect(listErased(preloadedPage)).toEqual([inFour.cfi]);
            expect(listDrawn(preloadedPage)).toEqual([alsoInFour.cfi]);
        });

        it('reports a removed highlight that cannot be erased', async () => {
            await drawOnPreloadedPageAsync();
            receive('removeHighlight', { id: inFour.id });
            const error = new Error('no overlay');
            preloadedPage.deleteAnnotation.mockRejectedValueOnce(error);

            service.attachToView(preloadedPage as never);
            await reported.settleAsync();

            expect(reported.reports).toEqual([ReportedErrors.reportOf(error)]);
        });
    });
});
