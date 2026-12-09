jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

jest.mock('@src/core/foliate/data/data_sources/FoliateBookEntryDataSource', () => ({
    FoliateBookEntryDataSource: { fetchAsync: jest.fn() },
}));

import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `FoliateReaderRepositoryImpl`'s settings: only what foliate itself is set with, by foliate's
 * own names. Written from the service's design: `setMaxColumnCount(count)`
 * and `setMaxInlineSize(pixels)` reach every slot, the ones built later too, and
 * start the layout timer; the layout mode, the pixel limit and the swipe flag
 * are Flutter's settings and belong to the services.
 */
describe('FoliateReaderRepositoryImpl settings', () => {
    const page = new ReaderPage();

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        page.tearDown();
    });

    /** What the paginator was told for [attribute], in order. */
    function listAttributeWrites(attribute: string): unknown[] {
        return page.renderer.setAttribute.mock.calls
            .filter((call: unknown[]) => call[0] === attribute)
            .map((call: unknown[]) => call[1]);
    }

    it('setMaxColumnCount gives every slot the count', () => {
        page.graph.foliateReaderRepositoryImpl.setMaxColumnCount(2);

        expect(listAttributeWrites('max-column-count')).toEqual(['2', '2', '2']);
    });

    it('setMaxInlineSize gives every slot the width as pixels', () => {
        page.graph.foliateReaderRepositoryImpl.setMaxInlineSize(640);

        expect(listAttributeWrites('max-inline-size')).toEqual(['640', '640', '640']);
    });

    it('the slot the book opens in takes the latest count and width, though they were set before it opened', async () => {
        page.graph.foliateReaderRepositoryImpl.setMaxColumnCount(2);
        page.graph.foliateReaderRepositoryImpl.setMaxInlineSize(640);
        page.renderer.setAttribute.mockClear();

        await page.graph.flutter.sendMainAsync({});

        expect(listAttributeWrites('max-column-count')).toContain('2');
        expect(listAttributeWrites('max-inline-size')).toContain('640');
    });

    it('the latest value wins for a slot built after several changes', async () => {
        page.graph.foliateReaderRepositoryImpl.setMaxColumnCount(2);
        page.graph.foliateReaderRepositoryImpl.setMaxColumnCount(1);
        page.renderer.setAttribute.mockClear();

        await page.graph.flutter.sendMainAsync({});

        expect(listAttributeWrites('max-column-count')).not.toContain('2');
        expect(listAttributeWrites('max-column-count')).toContain('1');
    });

    it.each([
        ['setMaxColumnCount', (): void => page.graph.foliateReaderRepositoryImpl.setMaxColumnCount(2)],
        ['setMaxInlineSize', (): void => page.graph.foliateReaderRepositoryImpl.setMaxInlineSize(640)],
    ])('%s starts the layout timer, so layoutSettled follows', async (_name, set) => {
        set();
        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toHaveLength(1);
    });

    it.each([
        ['setMaxColumnCount', (): void => page.graph.foliateReaderRepositoryImpl.setMaxColumnCount(2)],
        ['setMaxInlineSize', (): void => page.graph.foliateReaderRepositoryImpl.setMaxInlineSize(640)],
    ])('%s sent before the view has a renderer starts no layout timer', async (_name, set) => {
        for (const view of page.views) {
            view.renderer = undefined;
        }

        set();
        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toHaveLength(0);
    });

    it.each([
        '_spreadMode', '_maxInlineSize', '_gestureEnabled',
        '_attachSwipeBlocker', '_onSwipeBlock', 'setSpreadMode', 'setGestureEnabled',
    ])('the bridge holds no %s: that setting is Flutter\'s, and a service keeps it', (member) => {
        expect(member in page.graph.foliateReaderRepositoryImpl).toBe(false);
    });
});
