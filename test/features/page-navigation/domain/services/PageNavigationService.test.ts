import { PageNavigationSwipeRepositoryImpl } from '@src/features/page-navigation/data/repositories/PageNavigationSwipeRepositoryImpl';
jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { PageNavigationHostRepositoryImpl } from '@src/features/page-navigation/data/repositories/PageNavigationHostRepositoryImpl';
import { PageNavigationService } from '@src/features/page-navigation/domain/services/PageNavigationService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `PageNavigationService`: Flutter's `prevPage`, `nextPage`, `goto` and
 * `setGestureEnabled` routes, whether a swipe may turn the page, and the one
 * message `navigationFailed`. Written from the service's design:
 * it owns the `touchmove` listener the document-loaded runner attaches first
 * on every document, and it is the only sender of `navigationFailed`.
 */
describe('PageNavigationService', () => {
    const page = new ReaderPage();

    beforeEach(() => {
        page.setUp();
    });

    afterEach(() => {
        page.tearDown();
    });

    /** Whether a [type] event on [target] reaches the listeners on it. */
    function hasTouchReached(target: HTMLElement, type: string): boolean {
        const reached = jest.fn();
        target.addEventListener(type, reached);
        target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
        return reached.mock.calls.length > 0;
    }

    /** Whether a `touchmove` inside [doc] reaches the page's own listeners. */
    function hasTouchMoveReachedPage(doc: Document): boolean {
        return hasTouchReached(doc.body, 'touchmove');
    }

    it('registers prevPage, nextPage, goto and setGestureEnabled, and no other route', () => {
        const channel = new FakeFlutterChannelDataSource();

        new PageNavigationService(new PageNavigationSwipeRepositoryImpl(document.getElementById('app')!), new PageNavigationHostRepositoryImpl(channel), page.graph.foliateReaderRepository);

        expect(channel.registerMock.mock.calls.map((call: unknown[]) => call[0]).sort())
            .toEqual(['goto', 'nextPage', 'prevPage', 'setGestureEnabled']);
    });

    it('a document that loads after Flutter enabled gestures lets a swipe through', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.graph.flutter.sendSetGestureEnabled(true);
        const doc = page.createSectionDocument();

        page.loadSectionInView(doc);

        expect(hasTouchMoveReachedPage(doc)).toBe(true);
    });

    it('blocks a swipe in a document once the book is open', async () => {
        await page.graph.flutter.sendMainAsync({});
        const doc = page.createSectionDocument();

        page.loadSectionInView(doc);

        expect(hasTouchMoveReachedPage(doc)).toBe(false);
    });

    it('lets a swipe through when Flutter enables gestures, and blocks it again when it disables them', async () => {
        await page.graph.flutter.sendMainAsync({});
        const doc = page.createSectionDocument();
        page.loadSectionInView(doc);

        page.graph.flutter.sendSetGestureEnabled(true);
        expect(hasTouchMoveReachedPage(doc)).toBe(true);

        page.graph.flutter.sendSetGestureEnabled(false);
        expect(hasTouchMoveReachedPage(doc)).toBe(false);
    });

    it('a document a preload slot loads later follows the latest setting', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.graph.flutter.sendSetGestureEnabled(true);
        const doc = page.createSectionDocument();

        page.loadSectionIn(page.views[1], doc, 1);

        expect(hasTouchMoveReachedPage(doc)).toBe(true);
        page.graph.flutter.sendSetGestureEnabled(false);
        expect(hasTouchMoveReachedPage(doc)).toBe(false);
    });

    it.each(['touchmove', 'touchend'])('blocks a %s on the margins around the text, which no document sees, as it does in a document', async (type) => {
        await page.graph.flutter.sendMainAsync({});
        const doc = page.createSectionDocument();
        page.loadSectionInView(doc);
        const view = page.findActiveView() as unknown as HTMLElement;

        expect(hasTouchReached(view, type)).toBe(false);
        expect(hasTouchReached(doc.body, type)).toBe(false);

        page.graph.flutter.sendSetGestureEnabled(true);
        expect(hasTouchReached(view, type)).toBe(true);
        expect(hasTouchReached(doc.body, type)).toBe(true);
    });

    it('the swipe blocker is the first listener a loaded document gets', async () => {
        await page.graph.flutter.sendMainAsync({});
        const doc = page.createSectionDocument();
        const addListener = jest.spyOn(doc, 'addEventListener');

        page.loadSectionInView(doc);

        expect(addListener.mock.calls[0][0]).toBe('touchmove');
        expect(addListener.mock.calls[0][2]).toEqual({ capture: true, passive: false });
    });

    it('turns the page for prevPage and nextPage', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();

        await page.graph.flutter.sendNextPageAsync();
        await page.graph.flutter.sendPrevPageAsync();

        expect(page.findActiveView().goRight).toHaveBeenCalledTimes(1);
        expect(page.findActiveView().goLeft).toHaveBeenCalledTimes(1);
        expect(page.listSentOf('paintConfirmed')).toHaveLength(2);
    });

    it('sends navigationFailed when goto finds no target, and keeps the page', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        page.findActiveView().resolveNavigation.mockReturnValue(null);
        jest.spyOn(console, 'log').mockImplementation(() => undefined);

        await page.graph.flutter.sendGotoAsync('nowhere.xhtml');

        expect(page.listSentOf('navigationFailed')).toEqual([['navigationFailed']]);
        expect(page.listSentOf('paintConfirmed')).toHaveLength(0);
    });

    it('sends no navigationFailed when goto reaches its target', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        page.findActiveView().resolveNavigation.mockReturnValue({ index: 0 });
        jest.spyOn(console, 'log').mockImplementation(() => undefined);

        await page.graph.flutter.sendGotoAsync('epubcfi(/6/4)');

        expect(page.listSentOf('navigationFailed')).toHaveLength(0);
    });

    it('tellNavigationFailed sends navigationFailed, for the book-open service to ask once the book is open', () => {
        page.graph.pageNavigationService.tellNavigationFailed();

        expect(page.listSentOf('navigationFailed')).toEqual([['navigationFailed']]);
    });
});
