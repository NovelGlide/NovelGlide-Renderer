import { FoliateChapterResizeDataSource } from '@src/core/foliate/data/data_sources/FoliateChapterResizeDataSource';
import { FakeLaidOutSize, FakeResizeObserverRegistry } from '../../../../support/FakeResizeObserver';

/**
 * `FoliateChapterResizeDataSource`: tells when the chapter in view changes size
 * after its layout. The first report of a chapter only records its size; a
 * later one with another size is the change; watching a new chapter lets the
 * old one go; a chapter with no `body` (a fixed-layout page that is an SVG) has
 * no box to watch.
 */
describe('FoliateChapterResizeDataSource', () => {
    const registry = new FakeResizeObserverRegistry();
    const onResized = jest.fn();

    /** A document with a `body`, as a section of text has. */
    function buildTextDocument(): Document {
        return new DOMParser().parseFromString('<p>text</p>', 'text/html');
    }

    /** A document with no `body`, as an SVG page is. */
    function buildSvgDocument(): Document {
        return new DOMParser().parseFromString(
            '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
            'image/svg+xml',
        );
    }

    beforeEach(() => {
        onResized.mockClear();
        registry.install();
    });

    afterEach(() => {
        registry.uninstall();
    });

    it('records the first size it hears and tells nothing', () => {
        const doc = buildTextDocument();
        new FoliateChapterResizeDataSource(onResized).watch(doc);

        registry.reportSizeIn(doc, new FakeLaidOutSize(100, 200));

        expect(onResized).not.toHaveBeenCalled();
    });

    it('tells of a later size that differs', () => {
        const doc = buildTextDocument();
        new FoliateChapterResizeDataSource(onResized).watch(doc);

        registry.reportSizeIn(doc, new FakeLaidOutSize(100, 200));
        registry.reportSizeIn(doc, new FakeLaidOutSize(100, 300));

        expect(onResized).toHaveBeenCalledTimes(1);
    });

    it('lets the chapter watched before go when it watches another', () => {
        const watcher = new FoliateChapterResizeDataSource(onResized);
        const first = buildTextDocument();
        watcher.watch(first);

        watcher.watch(buildTextDocument());

        expect(registry.observers[0].disconnectCount).toBe(1);
    });

    it('watches nothing of a page with no body, and lets the chapter watched before go', () => {
        const watcher = new FoliateChapterResizeDataSource(onResized);
        const text = buildTextDocument();
        watcher.watch(text);
        registry.forgetObservers();

        watcher.watch(buildSvgDocument());

        expect(registry.observers).toEqual([]);
    });

    it('hears nothing of the chapter it let go when an SVG page replaces it', () => {
        const watcher = new FoliateChapterResizeDataSource(onResized);
        const text = buildTextDocument();
        watcher.watch(text);
        registry.reportSizeIn(text, new FakeLaidOutSize(100, 200));

        watcher.watch(buildSvgDocument());
        registry.reportSizeIn(text, new FakeLaidOutSize(100, 300));

        expect(onResized).not.toHaveBeenCalled();
    });
});
