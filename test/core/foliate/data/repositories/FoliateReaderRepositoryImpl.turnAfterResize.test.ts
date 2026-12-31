jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { FoliatePageMoveKindEnum } from '@src/core/foliate/domain/entities/FoliatePageMoveKindEnum';

import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * A rotation gives the container its new size before foliate lays the section
 * out again. A page turn that arrives in between has the section laid out at
 * the new size first, so it starts from the page the reader was on. While the
 * container has no room for a page, the turn waits.
 */
describe('FoliateReaderRepositoryImpl page turn after a resize', () => {
    const page = new ReaderPage();
    let doc: Document;
    let steps: string[];

    let container: HTMLElement;

    /** Has the section laid out for the size the container has now. */
    function layOutSection(): void {
        const { width, height } = container.getBoundingClientRect();
        doc.documentElement.style.width = `${width}px`;
        doc.documentElement.style.height = `${height}px`;
    }

    /** Gives the container [width] by [height]; its observers don't hear of it yet. */
    function resizeContainer(width: number, height: number): void {
        jest.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, width, height));
    }

    /** Has the reader watch a paginator that holds [container]. */
    function giveContainer(): void {
        const host = document.createElement('div');
        document.getElementById('app')!.appendChild(host);
        const shadowRoot = host.attachShadow({ mode: 'open' });
        container = document.createElement('div');
        container.id = 'container';
        shadowRoot.appendChild(container);
        page.renderer.shadowRoot = shadowRoot;
    }

    beforeEach(async () => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        await page.graph.flutter.sendMainAsync({});
        doc = page.createSectionDocument();
        giveContainer();
        resizeContainer(400, 800);
        layOutSection();
        page.loadSectionInView(doc);
        page.renderer.getContents.mockReturnValue([{ index: 0, doc }]);
        page.renderer.pages = 12;
        page.renderer.page = 5;
        page.relocate({ section: { current: 0, total: 2 } });
        steps = [];
        page.renderer.render!.mockReset().mockImplementation(() => {
            steps.push('render');
            layOutSection();
        });
        page.findActiveView().next.mockImplementation(async () => { steps.push('next'); });
        page.findActiveView().prev.mockImplementation(async () => { steps.push('prev'); });
    });

    afterEach(() => {
        page.tearDown();
    });

    it('lays the section out at the new size before it turns forward', async () => {
        resizeContainer(600, 300);

        await page.graph.foliateReaderRepository.turnPageForwardAsync();

        expect(steps).toEqual(['render', 'render', 'next']);
    });

    it('lays the section out at the new size before it turns back', async () => {
        resizeContainer(600, 300);

        await page.graph.foliateReaderRepository.turnPageBackwardAsync();

        expect(steps).toEqual(['render', 'render', 'prev']);
    });

    it('takes the page counted at the new size to tell whether the section ends here', async () => {
        resizeContainer(600, 300);
        page.renderer.render!.mockImplementation(() => {
            layOutSection();
            page.renderer.pages = 7;
            page.relocate({ section: { current: 0, total: 2 } });
        });
        const swap = jest.spyOn(page.graph.foliatePreloadDataSource, 'swapToSectionAsync')
            .mockResolvedValue(true);

        await page.graph.foliateReaderRepository.turnPageForwardAsync();

        expect(swap).toHaveBeenCalledWith(1, 0);
        expect(steps).toEqual([]);
    });

    it('stays in the section when the first layout still counts the pages of the old size', async () => {
        resizeContainer(600, 300);
        page.renderer.render!.mockImplementation(() => {
            // As foliate does: the text is measured before the root has its new size.
            page.renderer.pages = doc.documentElement.style.width === '600px' ? 19 : 7;
            layOutSection();
            page.relocate({ section: { current: 0, total: 2 } });
        });
        const swap = jest.spyOn(page.graph.foliatePreloadDataSource, 'swapToSectionAsync');

        await page.graph.foliateReaderRepository.turnPageForwardAsync();

        expect(swap).not.toHaveBeenCalled();
        expect(steps).toEqual(['next']);
    });

    it('lays the section out again when only the other side of the page changed', async () => {
        resizeContainer(400, 300);

        await page.graph.foliateReaderRepository.turnPageForwardAsync();

        expect(steps).toEqual(['render', 'render', 'next']);
    });

    it.each([[0, 800], [400, 0]])('waits while the container is %i by %i, then turns', async (width, height) => {
        resizeContainer(width, height);

        const turn = page.graph.foliateReaderRepository.turnPageForwardAsync();
        await page.settleAsync();
        page.reportContainerSize(width, height);
        await page.settleAsync();
        expect(steps).toEqual([]);

        resizeContainer(600, 300);
        page.reportContainerSize(600, 300);
        await turn;

        expect(steps).toEqual(['render', 'render', 'next']);
    });

    it('takes every turn asked for while it waited, in order', async () => {
        resizeContainer(0, 0);

        const turns = [
            page.graph.foliateReaderRepository.turnPageForwardAsync(),
            page.graph.foliateReaderRepository.turnPageForwardAsync(),
            page.graph.foliateReaderRepository.turnPageBackwardAsync(),
        ];
        resizeContainer(600, 300);
        await page.settleAsync();
        page.reportContainerSize(600, 300);
        await Promise.all(turns);

        expect(steps).toEqual(['render', 'render', 'next', 'next', 'prev']);
    });

    it('turns when the container is back at the size it had, which its observer never reports', async () => {
        page.reportContainerSize(400, 800);
        resizeContainer(0, 0);
        const turn = page.graph.foliateReaderRepository.turnPageForwardAsync();
        await page.settleAsync();

        resizeContainer(400, 800);
        page.reportContainerSize(400, 800);
        await turn;

        expect(steps).toEqual(['render', 'next']);
    });

    it('lets a jump asked for while a turn waits go after it, each with its own landing', async () => {
        resizeContainer(0, 0);
        const view = page.findActiveView();
        view.goTo.mockImplementation(async () => { steps.push('goTo'); });
        page.renderer.goTo.mockImplementation(async () => { steps.push('goTo'); });
        page.sent.mockClear();

        const moves = [
            page.graph.foliateReaderRepository.turnPageForwardAsync(),
            page.graph.foliateReaderRepository.gotoAsync('b.xhtml', FoliatePageMoveKindEnum.Jump),
        ];
        await page.settleAsync();
        expect(page.listSentOf('navigationLanded')).toHaveLength(0);
        resizeContainer(600, 300);
        page.reportContainerSize(600, 300);
        await Promise.all(moves);

        expect(steps).toEqual(['render', 'render', 'next', 'goTo']);
        expect(page.listSentOf('navigationLanded')).toHaveLength(2);
    });

    describe('on a page with only a picture, whose range has no client rects', () => {
        /** Has the last page shown start at [node], with [rectCount] client rects. */
        function showRange(node: Node, rectCount: number): void {
            const range = doc.createRange();
            range.setStart(node, 0);
            range.getClientRects = () => ({ length: rectCount }) as DOMRectList;
            page.relocate({ section: { current: 0, total: 2 }, range });
            page.renderer.render!.mockClear();
            steps = [];
            page.renderer.scrollToAnchor.mockClear().mockImplementation(async () => { steps.push('anchor'); });
        }

        it('returns to the element the page starts in before it turns', async () => {
            const box = doc.body.appendChild(doc.createElement('div'));
            showRange(box, 0);
            resizeContainer(600, 300);

            await page.graph.foliateReaderRepository.turnPageForwardAsync();

            expect(steps).toEqual(['render', 'render', 'anchor', 'next']);
            expect(page.renderer.scrollToAnchor).toHaveBeenCalledWith(box);
        });

        it('returns to the page shown before the container had no room', async () => {
            const box = doc.body.appendChild(doc.createElement('div'));
            showRange(box, 0);
            resizeContainer(0, 800);
            showRange(doc.body, 0);
            resizeContainer(600, 300);

            await page.graph.foliateReaderRepository.turnPageForwardAsync();

            expect(page.renderer.scrollToAnchor).toHaveBeenCalledWith(box);
        });

        it('returns to the picture when foliate laid the section out before a waiting turn did', async () => {
            const box = doc.body.appendChild(doc.createElement('div'));
            showRange(box, 0);
            resizeContainer(0, 800);
            const turn = page.graph.foliateReaderRepository.turnPageForwardAsync();
            await page.settleAsync();

            resizeContainer(600, 300);
            layOutSection();
            page.reportContainerSize(600, 300);
            await turn;

            expect(steps).toEqual(['render', 'anchor', 'next']);
            expect(page.renderer.scrollToAnchor).toHaveBeenCalledWith(box);
        });

        it.each([
            ['no room, so the turn starts from where the jump went', 0, 0],
            ['room, so the page it shows is the one to return to', 400, 1],
        ])('after a jump in the section with %s', async (_name, width, anchors) => {
            const box = doc.body.appendChild(doc.createElement('div'));
            showRange(box, 0);
            resizeContainer(width, 800);
            await page.graph.foliateReaderRepository.gotoAsync('a.xhtml', FoliatePageMoveKindEnum.Jump);
            page.renderer.scrollToAnchor.mockClear();
            resizeContainer(600, 300);

            await page.graph.foliateReaderRepository.turnPageForwardAsync();

            expect(page.renderer.scrollToAnchor).toHaveBeenCalledTimes(anchors);
        });

        it('leaves the anchor to foliate when the page shown was in another section', async () => {
            const other = document.implementation.createHTMLDocument();
            showRange(other.body.appendChild(other.createElement('div')), 0);
            resizeContainer(600, 300);

            await page.graph.foliateReaderRepository.turnPageForwardAsync();

            expect(page.renderer.scrollToAnchor).not.toHaveBeenCalled();
        });

        it.each([
            ['the page has text', 1, false, true],
            ['the range starts in text', 0, true, true],
            ['the size stayed', 0, false, false],
        ])('leaves the anchor to foliate when %s', async (_name, rectCount, isText, isResized) => {
            const node = isText ? doc.createTextNode('text') : doc.createElement('div');
            doc.body.appendChild(node);
            showRange(node, rectCount);
            if (isResized) {
                resizeContainer(600, 300);
            }

            await page.graph.foliateReaderRepository.turnPageForwardAsync();

            expect(page.renderer.scrollToAnchor).not.toHaveBeenCalled();
        });
    });

    it('does not lay out again a section already at the size of its container', async () => {
        await page.graph.foliateReaderRepository.turnPageForwardAsync();

        expect(steps).toEqual(['next']);
    });
});
