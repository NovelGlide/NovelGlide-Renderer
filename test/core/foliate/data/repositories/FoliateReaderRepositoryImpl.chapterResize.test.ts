jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `FoliateReaderRepositoryImpl` watches the chapter in view for a change of
 * size after its layout, as late web fonts make it, and starts the layout
 * settle timer for it. The first report of a chapter only records its size; a
 * later one with another size is the change; a new chapter in view lets the
 * old one go; a chapter with no `body` (a fixed-layout page that is an SVG)
 * has no box to watch.
 */
describe('FoliateReaderRepositoryImpl chapter resize', () => {
    const page = new ReaderPage();
    let startLayoutSettleTimer: jest.SpyInstance;

    /** A section document with a `body`, as a section of text has, in a frame of its own. */
    function buildTextDocument(): Document {
        const doc = page.createSectionDocument();
        doc.body.textContent = 'text';
        return doc;
    }

    /** A document with no `body`, as an SVG page is. */
    function buildSvgDocument(): Document {
        return new DOMParser().parseFromString(
            '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
            'image/svg+xml',
        );
    }

    beforeEach(async () => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        // The book opened, so the view in viewport listens for its chapters' loads.
        await page.graph.flutter.sendMainAsync({});
        startLayoutSettleTimer = jest.spyOn(page.graph.foliateReaderRepository, 'startLayoutSettleTimer');
    });

    afterEach(() => {
        page.tearDown();
    });

    it('records the first size it hears of the chapter in view and starts nothing', () => {
        const doc = buildTextDocument();
        page.loadSectionInView(doc);

        page.reportSizeIn(doc, 100, 200);

        expect(startLayoutSettleTimer).not.toHaveBeenCalled();
    });

    it('starts the layout settle timer for a later size that differs', () => {
        const doc = buildTextDocument();
        page.loadSectionInView(doc);

        page.reportSizeIn(doc, 100, 200);
        page.reportSizeIn(doc, 100, 300);

        expect(startLayoutSettleTimer).toHaveBeenCalledTimes(1);
    });

    it('starts nothing for a later report of the same size', () => {
        const doc = buildTextDocument();
        page.loadSectionInView(doc);

        page.reportSizeIn(doc, 100, 200);
        page.reportSizeIn(doc, 100, 200);

        expect(startLayoutSettleTimer).not.toHaveBeenCalled();
    });

    it('hears nothing more of the chapter it let go when another comes into view', () => {
        const first = buildTextDocument();
        page.loadSectionInView(first);
        page.reportSizeIn(first, 100, 200);

        page.loadSectionInView(buildTextDocument(), 1);
        page.reportSizeIn(first, 100, 300);

        expect(startLayoutSettleTimer).not.toHaveBeenCalled();
    });

    it('hears nothing of the chapter it let go when an SVG page replaces it', () => {
        const text = buildTextDocument();
        page.loadSectionInView(text);
        page.reportSizeIn(text, 100, 200);

        page.loadSectionInView(buildSvgDocument(), 1);
        page.reportSizeIn(text, 100, 300);

        expect(startLayoutSettleTimer).not.toHaveBeenCalled();
    });
});
