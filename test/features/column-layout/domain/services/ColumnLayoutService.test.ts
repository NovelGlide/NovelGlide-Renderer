jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { ColumnLayoutService } from '@src/features/column-layout/domain/services/ColumnLayoutService';
import { ColumnLayoutHostRepositoryImpl } from '@src/features/column-layout/data/repositories/ColumnLayoutHostRepositoryImpl';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `ColumnLayoutService`: Flutter's `setSpreadMode` and `setMaxInlineSize`
 * routes. Written from the service's design: it owns the layout mode
 * and the column width limit, refuses a bad value and a repeated one, turns the
 * mode into a column count, and hands the bridge `setMaxColumnCount(count)` and
 * `setMaxInlineSize(pixels)`, which reach every slot, the ones built later too.
 */
describe('ColumnLayoutService', () => {
    const page = new ReaderPage();

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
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

    it('registers setSpreadMode and setMaxInlineSize, and no other route', () => {
        const channel = new FakeFlutterChannelDataSource();

        new ColumnLayoutService(
            new ColumnLayoutHostRepositoryImpl(channel),
            page.graph.foliateReaderRepository,
        );

        expect(channel.registerMock.mock.calls.map((call: unknown[]) => call[0]).sort())
            .toEqual(['setMaxInlineSize', 'setSpreadMode']);
    });

    it('a spread mode sets two columns on every slot, and single sets one again', () => {
        page.graph.flutter.sendSetSpreadMode({ mode: 'spread' });
        page.graph.flutter.sendSetSpreadMode({ mode: 'single' });

        // Three slots, each told once per change.
        expect(listAttributeWrites('max-column-count')).toEqual(['2', '2', '2', '1', '1', '1']);
    });

    it('a mode the layout already has is not sent again', () => {
        page.graph.flutter.sendSetSpreadMode({ mode: 'spread' });
        page.renderer.setAttribute.mockClear();

        page.graph.flutter.sendSetSpreadMode({ mode: 'spread' });

        expect(listAttributeWrites('max-column-count')).toEqual([]);
    });

    it('the first single sets one column on every slot, and a second one is not sent again', () => {
        page.graph.flutter.sendSetSpreadMode({ mode: 'single' });
        expect(listAttributeWrites('max-column-count')).toEqual(['1', '1', '1']);

        page.graph.flutter.sendSetSpreadMode({ mode: 'single' });
        expect(listAttributeWrites('max-column-count')).toEqual(['1', '1', '1']);
    });

    it('a single sent before main reaches the slot the book opens in', async () => {
        page.graph.flutter.sendSetSpreadMode({ mode: 'single' });
        page.renderer.setAttribute.mockClear();

        await page.graph.flutter.sendMainAsync({});

        expect(listAttributeWrites('max-column-count')).toContain('1');
    });

    it('a pixel size sets the column width limit on every slot', () => {
        page.graph.flutter.sendSetMaxInlineSize({ pixels: 720 });

        expect(listAttributeWrites('max-inline-size')).toEqual(['720px', '720px', '720px']);
    });

    it('a pixel size the layout already has is not sent again, and a new one is', () => {
        page.graph.flutter.sendSetMaxInlineSize({ pixels: 720 });
        page.renderer.setAttribute.mockClear();

        page.graph.flutter.sendSetMaxInlineSize({ pixels: 720 });
        expect(listAttributeWrites('max-inline-size')).toEqual([]);

        page.graph.flutter.sendSetMaxInlineSize({ pixels: 640 });
        expect(listAttributeWrites('max-inline-size')).toEqual(['640px', '640px', '640px']);
    });

    it.each([
        [Number.NaN], [Number.POSITIVE_INFINITY], [0], [-1], [-720],
    ])('refuses %p pixels, warns and tells no slot', (pixels) => {
        page.graph.flutter.sendSetMaxInlineSize({ pixels });

        expect(console.warn).toHaveBeenCalledWith(`[MaxInlineSize] invalid pixels: ${pixels}`);
        expect(listAttributeWrites('max-inline-size')).toEqual([]);
    });

    it.each([['a string pixels', { pixels: '640' }], ['no pixels', {}], ['no data', undefined]])('a pixel size of %s is warned of: no slot is told', (_label, payload) => {
        page.graph.flutter.sendSetMaxInlineSize(payload);

        expect(listAttributeWrites('max-inline-size')).toEqual([]);
        expect(jest.mocked(console.warn).mock.calls).toEqual([['setMaxInlineSize: malformed payload']]);
    });

    it.each([['an unknown mode', { mode: 'triple' }], ['no mode', {}]])('%s is a single-column layout: it sets one column at first and returns spread to one column', (_label, payload) => {
        page.graph.flutter.sendSetSpreadMode(payload);
        expect(listAttributeWrites('max-column-count')).toEqual(['1', '1', '1']);
        page.renderer.setAttribute.mockClear();

        page.graph.flutter.sendSetSpreadMode({ mode: 'spread' });
        page.graph.flutter.sendSetSpreadMode(payload);

        expect(listAttributeWrites('max-column-count')).toEqual(['2', '2', '2', '1', '1', '1']);
    });

    it.each([['no data', undefined], ['null', null], ['a string', 'spread'], ['a number', 7]])('a spread mode of %s is warned of: it does not throw and the layout keeps its mode', (_label, payload) => {
        page.graph.flutter.sendSetSpreadMode({ mode: 'spread' });
        page.renderer.setAttribute.mockClear();

        expect(() => page.graph.flutter.sendSetSpreadMode(payload)).not.toThrow();

        expect(listAttributeWrites('max-column-count')).toEqual([]);
        expect(jest.mocked(console.warn).mock.calls).toEqual([['setSpreadMode: malformed payload']]);
    });

    it('values Flutter sent before main reach the slot the book opens in', async () => {
        page.graph.flutter.sendSetSpreadMode({ mode: 'spread' });
        page.graph.flutter.sendSetMaxInlineSize({ pixels: 640 });
        page.renderer.setAttribute.mockClear();

        await page.graph.flutter.sendMainAsync({});

        expect(listAttributeWrites('max-column-count')).toContain('2');
        expect(listAttributeWrites('max-inline-size')).toContain('640px');
    });

    it('a change of the layout sends layoutSettled once it settles, and a repeat sends nothing', async () => {
        page.graph.flutter.sendSetSpreadMode({ mode: 'spread' });
        await jest.advanceTimersByTimeAsync(1000);
        expect(page.listSentOf('layoutSettled')).toHaveLength(1);
        page.sent.mockClear();

        page.graph.flutter.sendSetSpreadMode({ mode: 'spread' });
        page.graph.flutter.sendSetMaxInlineSize({ pixels: -1 });
        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toHaveLength(0);
    });

    it('the bridge holds no layout mode or width limit of its own', () => {
        const members = ['_spreadMode', '_maxInlineSize', 'setSpreadMode'];

        expect(members.filter((member) => member in page.graph.foliateReaderRepository)).toEqual([]);
    });
});
