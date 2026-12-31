import { BookTextBackdropDataSource } from '@src/core/book-text/data/data_sources/BookTextBackdropDataSource';
import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';
import { TextStyleBookCssDataSource } from '@src/features/text-style/data/data_sources/TextStyleBookCssDataSource';
import { TextStyleDocumentRepositoryImpl } from '@src/features/text-style/data/repositories/TextStyleDocumentRepositoryImpl';

jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { TextStyleHostRepositoryImpl } from '@src/features/text-style/data/repositories/TextStyleHostRepositoryImpl';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { TextStyleService } from '@src/features/text-style/domain/services/TextStyleService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { ReaderPage } from '../../../../support/ReaderPage';
import { FakeBookSection } from '../../../../support/FakeBookSection';
import { FakeEmptyBook } from '../../../../support/FakeFoliateViewElement';

/**
 * `TextStyleService`: Flutter's `setFontColor`, `setFontSize`, `setLineHeightScale`
 * and `setJustified` routes. Written from the service's design: it owns the reader's font size, line height, font colour and
 * justification, writes them on the root of every loaded document and of each
 * document as it loads, and asks the reading aid to redraw its readings after a
 * colour change and to hold them back while a size drags.
 */
describe('TextStyleService', () => {
    const page = new ReaderPage();
    const FONT_COLOR = 'rgb(10, 20, 30)';

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        page.renderer.getContents.mockReturnValue([]);
        page.tearDown();
    });

    /** Has foliate report [docs] as the loaded section documents, a section each. */
    function reportLoadedDocuments(docs: readonly Document[]): void {
        page.renderer.getContents.mockReturnValue(docs.map((doc, index) => ({ doc, index })));
    }

    /** The value of the CSS variable [name] in the inline style of [doc]'s root. */
    function readRootVariable(doc: Document, name: string): string {
        return doc.documentElement.style.getPropertyValue(name);
    }

    it('registers setFontColor, setFontSize, setLineHeightScale and setJustified, and no other route', () => {
        const channel = new FakeFlutterChannelDataSource();

        new TextStyleService(
            new TextStyleDocumentRepositoryImpl(new TextStyleBookCssDataSource(), new BookTextBackdropDataSource()),
            new TextStyleHostRepositoryImpl(channel),
            page.graph.foliateReaderRepository,
            page.graph.readingAidService,
            page.graph.textMarkService,
            page.graph.pageNumberService,
        );

        expect(channel.registerMock.mock.calls.map((call: unknown[]) => call[0]).sort())
            .toEqual(['setFontColor', 'setFontSize', 'setJustified', 'setLineHeightScale']);
    });

    it.each([
        ['setFontColor', 12], ['setFontSize', '21'], ['setLineHeightScale', null], ['setJustified', 'true'],
    ])('a malformed %s (%p) is warned of and changes no document', (route, payload) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const doc = page.createSectionDocument();
        reportLoadedDocuments([doc]);
        const before = doc.documentElement.outerHTML;

        page.graph.flutterChannelDataSource.receive(route as string, payload);

        expect(doc.documentElement.outerHTML).toBe(before);
        expect(warn.mock.calls).toEqual([[`${route}: malformed payload`]]);
    });

    it.each([
        ['setFontSize', '--reader-font-size', '21px', (): void => page.graph.flutter.sendSetFontSize(21)],
        ['setLineHeightScale', '--reader-line-scale', '1.9', (): void => page.graph.flutter.sendSetLineHeightScale(1.9)],
        ['setFontColor', '--reader-font-color', FONT_COLOR, (): void => page.graph.flutter.sendSetFontColor(FONT_COLOR)],
    ])('%s puts %s: %s on the root of every loaded document', (_name, variable, value, change) => {
        const docs = [page.createSectionDocument(), page.createSectionDocument()];
        reportLoadedDocuments(docs);

        change();

        expect(docs.map((doc) => readRootVariable(doc, variable as string))).toEqual([value, value]);
    });

    it.each([
        ['vertical-rl', '5px', true],
        ['vertical-lr', '5px', true],
        ['horizontal-tb', '0px', false],
    ])('a document in %s as it loads: the book\'s own readings stand %s aside: %s', (
        writingMode, offset, isAside,
    ) => {
        const doc = page.createSectionDocument();
        const { defaultView } = doc;
        const readStyle = defaultView!.getComputedStyle.bind(defaultView);
        // jsdom doesn't know writing-mode.
        jest.spyOn(defaultView!, 'getComputedStyle')
            .mockImplementation((element) => Object.assign(readStyle(element), { writingMode }));

        page.graph.textStyleService.applyStyleOnLoad(doc);

        expect(readRootVariable(doc, '--reader-ruby-offset')).toBe(offset);
        expect(doc.documentElement.classList.contains('reader-ruby-offset')).toBe(isAside);
    });

    it.each([
        ['a reading anywhere in it', '<p>前</p><p><ruby>漢字<rt>かんじ</rt></ruby></p>', true],
        ['a ruby without a reading', '<p><ruby>漢字</ruby></p>', false],
        ['a blank reading', '<p><ruby>漢字<rt> </rt></ruby></p>', false],
        ['no ruby', '<p>漢字</p>', false],
    ])('a document with %s as it loads: every line gets the room for readings', (_, html, isLineWidened) => {
        const doc = page.createSectionDocument();
        doc.body.innerHTML = html;

        page.graph.textStyleService.applyStyleOnLoad(doc);

        expect(doc.documentElement.classList.contains('reader-ruby')).toBe(isLineWidened);
    });

    it('aligns the book\'s own readings once a loaded document is laid out, and again when its fonts are in', async () => {
        const alignSpy = jest.spyOn(TextStyleDocumentRepositoryImpl.prototype, 'alignRubyReadings').mockReturnValue();
        const doc = page.createSectionDocument();
        const fontLoads: (() => void)[] = [];
        Object.defineProperty(doc, 'fonts', {
            configurable: true,
            get: () => ({ ready: new Promise<void>((resolve) => { fontLoads.push(resolve); }) }),
        });

        page.graph.textStyleService.applyStyleOnLoad(doc);
        await jest.advanceTimersByTimeAsync(0);
        expect(alignSpy).not.toHaveBeenCalled();
        fontLoads[0]();
        await jest.advanceTimersByTimeAsync(0);
        expect(alignSpy).toHaveBeenCalledTimes(1);
        fontLoads[1]();
        await jest.advanceTimersByTimeAsync(0);
        expect(alignSpy).toHaveBeenCalledTimes(2);
        expect(alignSpy.mock.calls.every(([aligned]) => aligned === doc)).toBe(true);
        alignSpy.mockRestore();
    });

    it('logs a failure to align the book\'s own readings', async () => {
        const failure = new TypeError('a bug of our own');
        const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        const alignSpy = jest.spyOn(TextStyleDocumentRepositoryImpl.prototype, 'alignRubyReadings')
            .mockImplementation(() => { throw failure; });

        page.graph.textStyleService.applyStyleOnLoad(page.createSectionDocument());
        await jest.advanceTimersByTimeAsync(0);

        expect(error.mock.calls).toEqual([[failure]]);
        alignSpy.mockRestore();
    });

    it('aligns the book\'s own readings of every reflowed document once a new layout settled, not before', () => {
        const alignSpy = jest.spyOn(TextStyleDocumentRepositoryImpl.prototype, 'alignRubyReadings').mockReturnValue();
        const docs = [page.createSectionDocument(), page.createSectionDocument(), page.createSectionDocument()];
        reportLoadedDocuments(docs);
        jest.spyOn(page.graph.foliateReaderRepository, 'isFixedLayoutDocument')
            .mockImplementation((doc) => doc === docs[1]);

        page.graph.flutter.sendSetFontSize(21);
        expect(alignSpy).not.toHaveBeenCalled();
        page.graph.textStyleService.handleLayoutSettled();

        const alignedIndexes = new Set(alignSpy.mock.calls.map(([aligned]) => docs.indexOf(aligned)));
        expect([...alignedIndexes]).toEqual([0, 2]);
        alignSpy.mockRestore();
    });

    it('a settled layout aligns the readings of a section out of view only once it has the new font size', () => {
        const doc = page.createSectionDocument();
        reportLoadedDocuments([doc]);
        page.graph.flutter.sendSetFontSize(21);
        doc.documentElement.style.removeProperty('--reader-font-size');
        const sizesAtAlign: string[] = [];
        const alignSpy = jest.spyOn(TextStyleDocumentRepositoryImpl.prototype, 'alignRubyReadings')
            .mockImplementation((aligned) => { sizesAtAlign.push(readRootVariable(aligned, '--reader-font-size')); });

        page.graph.textStyleService.handleLayoutSettled();

        // The fake shows the same document in each of the three slots.
        expect(new Set(sizesAtAlign)).toEqual(new Set(['21px']));
        alignSpy.mockRestore();
    });

    it('a document whose frame is already gone keeps the readings in place', () => {
        const doc = document.implementation.createHTMLDocument();

        new TextStyleDocumentRepositoryImpl(new TextStyleBookCssDataSource(), new BookTextBackdropDataSource()).writeRubyOffset(doc);

        expect(readRootVariable(doc, '--reader-ruby-offset')).toBe('0px');
        expect(doc.documentElement.classList.contains('reader-ruby-offset')).toBe(false);
    });

    it('a new text colour draws the marks again, once it is on every document; the same one does not', () => {
        const doc = page.createSectionDocument();
        reportLoadedDocuments([doc]);
        const colorsAtRedraw: string[] = [];
        jest.spyOn(page.graph.textMarkService, 'redrawLayers')
            .mockImplementation(() => { colorsAtRedraw.push(readRootVariable(doc, '--reader-font-color')); });

        page.graph.flutter.sendSetFontColor(FONT_COLOR);
        page.graph.flutter.sendSetFontColor(FONT_COLOR);
        page.graph.flutter.sendSetFontSize(21);

        expect(colorsAtRedraw).toEqual([FONT_COLOR]);
    });

    describe('the colours of the texts', () => {
        /** The colour each text of [doc] is shown in: that of its one group. */
        function readTextColor(doc: Document): string {
            return readRootVariable(doc, '--reader-text-color-0');
        }

        /** Has every document hold one group of texts, shown in [chooseColor]'s answer. */
        function stubTextColors(chooseColor: (...colors: (string | undefined)[]) => string): jest.SpyInstance {
            return jest.spyOn(TextStyleDocumentRepositoryImpl.prototype, 'groupTextColors').mockImplementation(() => [{
                chooseColor: (fontColor: SharedCssColorEntity, pageColor: SharedCssColorEntity | null) => (
                    new SharedCssColorEntity(chooseColor(fontColor.value, pageColor?.value))
                ),
                findShownBackdrop: (pageColor: SharedCssColorEntity | null) => (
                    new SharedCssColorEntity(`under it ${pageColor?.value}`)
                ),
            } as never]);
        }

        beforeEach(async () => {
            await page.graph.flutter.sendMainAsync({});
        });

        it('go to the page numbers, with what is behind the body', () => {
            const recolorNumbers = jest.spyOn(page.graph.pageNumberService, 'recolorNumbers');
            stubTextColors(() => 'rgb(1, 1, 1)');
            const doc = page.createSectionDocument();
            page.loadSectionIn(page.views[1], doc);
            reportLoadedDocuments([doc]);
            recolorNumbers.mockClear();

            page.graph.flutter.sendSetPageColor('rgb(18, 18, 18)');

            expect(recolorNumbers.mock.calls.map(([target, text, behind]) => [target === doc, text.value, behind?.value]))
                .toContainEqual([true, 'rgb(1, 1, 1)', 'under it rgb(18, 18, 18)']);
        });

        it('the page numbers go by the reader\'s own where the book sets none, or has no text', () => {
            const recolorNumbers = jest.spyOn(page.graph.pageNumberService, 'recolorNumbers');
            const doc = page.createSectionDocument();
            reportLoadedDocuments([doc]);
            page.graph.flutter.sendSetPageColor('rgb(18, 18, 18)');
            recolorNumbers.mockClear();

            page.graph.flutter.sendSetFontColor(FONT_COLOR);

            expect(recolorNumbers.mock.calls.map(([target, text, behind]) => [target === doc, text.value, behind?.value]))
                .toContainEqual([true, FONT_COLOR, 'rgb(18, 18, 18)']);
        });

        it('go by the reader\'s text and page of now, in every reflowed document, with the readings', () => {
            stubTextColors((fontColor, pageColor) => `${fontColor} on ${pageColor}`);
            const [doc, neighbour] = [page.createSectionDocument(), page.createSectionDocument()];
            page.loadSectionIn(page.views[1], doc);
            page.loadSectionIn(page.views[1], neighbour);
            reportLoadedDocuments([doc, neighbour]);
            const recolorReadings = jest.spyOn(page.graph.readingAidService, 'recolorReadings');
            expect(readTextColor(doc)).toBe('unset on undefined');

            page.graph.flutter.sendSetFontColor(FONT_COLOR);
            expect([doc, neighbour].map(readTextColor)).toEqual([`${FONT_COLOR} on undefined`, `${FONT_COLOR} on undefined`]);
            expect(recolorReadings).toHaveBeenCalledTimes(1);

            page.graph.flutter.sendSetPageColor('rgb(18, 18, 18)');
            expect([doc, neighbour].map(readTextColor))
                .toEqual([`${FONT_COLOR} on rgb(18, 18, 18)`, `${FONT_COLOR} on rgb(18, 18, 18)`]);
            expect(recolorReadings).toHaveBeenCalledTimes(2);
        });

        it('pictures read since hold for the colours that come after', async () => {
            let hasRead = false;
            jest.spyOn(TextStyleDocumentRepositoryImpl.prototype, 'finishBackdropsAsync').mockResolvedValue(true);
            jest.spyOn(TextStyleDocumentRepositoryImpl.prototype, 'groupTextColors').mockImplementation(() => {
                const isOverPicture = hasRead;
                hasRead = true;
                return [{
                    chooseColor: (fontColor: SharedCssColorEntity) => (
                        new SharedCssColorEntity(`${fontColor.value}, ${isOverPicture ? 'the picture' : 'nothing'}`)
                    ),
                    findShownBackdrop: () => null,
                } as never];
            });
            const doc = page.createSectionDocument();
            page.loadSectionIn(page.views[1], doc);
            reportLoadedDocuments([doc]);
            await jest.advanceTimersByTimeAsync(0);

            page.graph.flutter.sendSetFontColor(FONT_COLOR);

            expect(readTextColor(doc)).toBe(`${FONT_COLOR}, the picture`);
        });

        it('a page laid out as one takes none, nor the reader\'s own', () => {
            const doc = page.createSectionDocument();
            reportLoadedDocuments([doc]);
            jest.spyOn(page.graph.foliateReaderRepository, 'isFixedLayoutDocument').mockReturnValue(true);

            page.graph.flutter.sendSetFontColor(FONT_COLOR);

            expect(doc.documentElement.style.cssText).toBe('');
        });

        it('a document whose load was not told of takes none, without error', () => {
            const doc = page.createSectionDocument();
            reportLoadedDocuments([doc]);

            page.graph.flutter.sendSetFontColor(FONT_COLOR);

            expect(readTextColor(doc)).toBe('');
        });

        it('are read as a document loads, and not again on a colour', () => {
            const groupTextColors = stubTextColors((fontColor) => fontColor!);
            const doc = page.createSectionDocument();
            page.loadSectionIn(page.views[1], doc);
            reportLoadedDocuments([doc]);
            groupTextColors.mockClear();

            page.graph.flutter.sendSetFontColor(FONT_COLOR);
            page.graph.flutter.sendSetPageColor('rgb(18, 18, 18)');

            expect(groupTextColors).not.toHaveBeenCalled();
        });

        it.each([[true, 'rgb(2, 2, 2)', 1], [false, 'rgb(1, 1, 1)', 0]])(
            'pictures read since: %s; the texts are judged again and the marks and readings drawn again if so',
            async (hasPictures, expected, times) => {
                let color = 'rgb(1, 1, 1)';
                stubTextColors(() => color);
                let finishReading: (hadPictures: boolean) => void = () => undefined;
                jest.spyOn(TextStyleDocumentRepositoryImpl.prototype, 'finishBackdropsAsync')
                    .mockReturnValue(new Promise((resolve) => { finishReading = resolve; }));
                const redrawMarks = jest.spyOn(page.graph.textMarkService, 'redrawMarksInDocument');
                const recolorReadings = jest.spyOn(page.graph.readingAidService, 'recolorReadings');
                const doc = page.createSectionDocument();
                page.loadSectionIn(page.views[1], doc);
                expect(readTextColor(doc)).toBe('rgb(1, 1, 1)');
                redrawMarks.mockClear();
                recolorReadings.mockClear();

                color = 'rgb(2, 2, 2)';
                finishReading(hasPictures);
                await jest.advanceTimersByTimeAsync(0);

                expect(readTextColor(doc)).toBe(expected);
                expect(recolorReadings).toHaveBeenCalledTimes(times);
                expect(redrawMarks.mock.calls).toEqual(hasPictures ? [[doc]] : []);
            },
        );

        it('a page laid out as one keeps its colours once its pictures are read: only its marks are drawn again', async () => {
            const doc = page.createSectionDocument();
            jest.spyOn(page.graph.foliateReaderRepository, 'isFixedLayoutDocument').mockReturnValue(true);
            jest.spyOn(TextStyleDocumentRepositoryImpl.prototype, 'finishBackdropsAsync').mockResolvedValue(true);
            const redrawMarks = jest.spyOn(page.graph.textMarkService, 'redrawMarksInDocument');
            const recolorReadings = jest.spyOn(page.graph.readingAidService, 'recolorReadings');

            page.graph.textStyleService.applyStyleOnLoad(doc);
            await jest.advanceTimersByTimeAsync(0);

            expect(redrawMarks.mock.calls).toEqual([[doc]]);
            expect(recolorReadings).not.toHaveBeenCalled();
            expect(doc.documentElement.style.cssText).toBe('');
        });

        it('a failure to read the pictures is reported', async () => {
            const error = new Error('no canvas');
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            jest.spyOn(TextStyleDocumentRepositoryImpl.prototype, 'finishBackdropsAsync').mockReturnValue(Promise.reject(error));

            page.graph.textStyleService.applyStyleOnLoad(page.createSectionDocument());
            await jest.advanceTimersByTimeAsync(0);

            expect(consoleError).toHaveBeenCalledWith(error);
        });
    });

    it('a document that loads after a change takes the reader\'s values before its first layout', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.graph.flutter.sendSetFontSize(21);
        page.graph.flutter.sendSetLineHeightScale(1.9);
        page.graph.flutter.sendSetFontColor(FONT_COLOR);
        const doc = page.createSectionDocument();

        page.loadSectionIn(page.views[1], doc);

        expect(readRootVariable(doc, '--reader-font-size')).toBe('21px');
        expect(readRootVariable(doc, '--reader-line-scale')).toBe('1.9');
        expect(readRootVariable(doc, '--reader-font-color')).toBe(FONT_COLOR);
    });

    it('a page of a fixed-layout book that loads takes no value: it is shown as the book drew it', async () => {
        await page.graph.flutter.sendMainAsync({});
        const view = page.findActiveView();
        view.isFixedLayout = true;
        view.book = new FakeEmptyBook([new FakeBookSection('page.xhtml')]);
        view.book.rendition = { layout: 'pre-paginated' };
        page.graph.flutter.sendSetFontSize(21);
        const doc = page.createSectionDocument();
        doc.body.innerHTML = '<p><ruby>漢字<rt>かんじ</rt></ruby></p>';

        page.loadSectionIn(page.views[1], doc);

        expect(readRootVariable(doc, '--reader-font-size')).toBe('');
        expect(doc.documentElement.classList.contains('reader-justified')).toBe(false);
        expect(doc.documentElement.classList.contains('reader-ruby')).toBe(false);
    });

    it('a size set while a fixed-layout page is in view goes to a reflowed neighbour at once', async () => {
        await page.graph.flutter.sendMainAsync({});
        const neighbour = page.createSectionDocument();
        page.loadSectionIn(page.views[1], neighbour);
        page.findActiveView().isFixedLayout = true;
        reportLoadedDocuments([neighbour]);

        page.graph.flutter.sendSetFontSize(21);

        expect(readRootVariable(neighbour, '--reader-font-size')).toBe('21px');
        expect(page.listSentOf('layoutSettled')).toHaveLength(0);
    });

    it('starts from 16px, the book\'s line height and the colour "unset"', async () => {
        await page.graph.flutter.sendMainAsync({});
        const doc = page.createSectionDocument();

        page.loadSectionIn(page.views[1], doc);

        expect(readRootVariable(doc, '--reader-font-size')).toBe('16px');
        expect(readRootVariable(doc, '--reader-line-scale')).toBe('1');
        expect(readRootVariable(doc, '--reader-font-color')).toBe('unset');
    });

    it('tells Flutter the least line height scale of the section in view, once until it changes', async () => {
        await page.graph.flutter.sendMainAsync({});
        const plain = page.createSectionDocument();
        const withReadings = page.createSectionDocument();
        withReadings.body.innerHTML = '<p><ruby>字<rt>じ</rt></ruby></p>';

        page.loadSectionInView(plain);
        page.loadSectionInView(plain);
        page.loadSectionInView(withReadings);
        page.loadSectionInView(plain);

        expect(page.listSentOf('setMinLineHeightScale')).toEqual([
            ['setMinLineHeightScale', { minLineHeightScale: 0.7 }],
            ['setMinLineHeightScale', { minLineHeightScale: 1 }],
            ['setMinLineHeightScale', { minLineHeightScale: 0.7 }],
        ]);
    });

    it.each(['taiwanZhuyin', 'hanyuPinyin'])(
        'the least is the book\'s line height while the reading aid (%s) is on, and less again once it is off', async (zhReadingMode) => {
            await page.graph.flutter.sendMainAsync({});
            const doc = page.createSectionDocument();
            page.loadSectionInView(doc);
            reportLoadedDocuments([doc]);

            for (const enabled of [true, false]) {
                page.graph.flutterChannelDataSource.receive('setReadingAid', {
                    enabled, zhReadingMode, language: 'chinese', toneSandhi: true,
                });
                page.graph.textStyleService.handleLayoutSettled();
            }

            expect(page.listSentOf('setMinLineHeightScale')).toEqual([
                ['setMinLineHeightScale', { minLineHeightScale: 0.7 }],
                ['setMinLineHeightScale', { minLineHeightScale: 1 }],
                ['setMinLineHeightScale', { minLineHeightScale: 0.7 }],
            ]);
        },
    );

    it('a page laid out as one in view tells Flutter no least line height scale', async () => {
        await page.graph.flutter.sendMainAsync({});
        const withReadings = page.createSectionDocument();
        withReadings.body.innerHTML = '<p><ruby>字<rt>じ</rt></ruby></p>';
        page.loadSectionInView(withReadings);
        const fixedPage = page.createSectionDocument();
        jest.spyOn(page.graph.foliateReaderRepository, 'isFixedLayoutDocument')
            .mockImplementation((doc) => doc === fixedPage);

        page.loadSectionInView(fixedPage);
        page.graph.textStyleService.handleLayoutSettled();
        page.graph.textStyleService.tellMinLineHeightScale();

        expect(page.listSentOf('setMinLineHeightScale')).toEqual([
            ['setMinLineHeightScale', { minLineHeightScale: 1 }],
        ]);
    });

    it('a document that loads has the line heights its book sets as variables', async () => {
        await page.graph.flutter.sendMainAsync({});
        const doc = page.createSectionDocument();
        doc.body.innerHTML = '<p style="line-height: 1.8">字</p>';

        page.loadSectionIn(page.views[1], doc);

        expect(doc.querySelector('p')!.style.getPropertyValue('--reader-book-line-height')).toBe('1.8em');
    });

    it('a document that loads takes the justified class when Flutter turned it on', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.graph.flutter.sendSetJustified(true);
        const doc = page.createSectionDocument();

        page.loadSectionIn(page.views[1], doc);

        expect(doc.documentElement.classList.contains('reader-justified')).toBe(true);
    });

    it('setJustified puts the justified class on every loaded document and takes it off', () => {
        const docs = [page.createSectionDocument(), page.createSectionDocument()];
        reportLoadedDocuments(docs);

        page.graph.flutter.sendSetJustified(true);
        expect(docs.map((doc) => doc.documentElement.classList.contains('reader-justified'))).toEqual([true, true]);

        page.graph.flutter.sendSetJustified(false);
        expect(docs.map((doc) => doc.documentElement.classList.contains('reader-justified'))).toEqual([false, false]);
    });

    it('a new font colour recolours the readings where they stand and lays nothing out again', async () => {
        const redraw = jest.spyOn(ReadingAidService.prototype, 'redrawReadings');
        const recolor = jest.spyOn(ReadingAidService.prototype, 'recolorReadings');

        page.graph.flutter.sendSetFontColor(FONT_COLOR);
        await jest.advanceTimersByTimeAsync(1000);

        expect(recolor).toHaveBeenCalledTimes(1);
        expect(redraw).not.toHaveBeenCalled();
        expect(page.listSentOf('layoutSettled')).toHaveLength(0);
    });

    it('a font colour the reader has already changes nothing', () => {
        page.graph.flutter.sendSetFontColor(FONT_COLOR);
        const recolor = jest.spyOn(ReadingAidService.prototype, 'recolorReadings');
        const doc = page.createSectionDocument();
        reportLoadedDocuments([doc]);
        doc.documentElement.style.removeProperty('--reader-font-color');

        page.graph.flutter.sendSetFontColor(FONT_COLOR);

        expect(recolor).not.toHaveBeenCalled();
        expect(readRootVariable(doc, '--reader-font-color')).toBe('');
    });

    it.each([
        ['setFontSize', (): void => page.graph.flutter.sendSetFontSize(23)],
        ['setLineHeightScale', (): void => page.graph.flutter.sendSetLineHeightScale(2.2)],
        ['setJustified', (): void => page.graph.flutter.sendSetJustified(true)],
    ])('%s lays the page out again: layoutSettled is sent once it settles', async (_name, change) => {
        change();
        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toHaveLength(1);
    });

    it.each([
        ['setFontSize', (): void => page.graph.flutter.sendSetFontSize(23)],
        ['setLineHeightScale', (): void => page.graph.flutter.sendSetLineHeightScale(2.2)],
        ['setJustified', (): void => page.graph.flutter.sendSetJustified(true)],
    ])('%s moves the characters: the readings are dropped at once, and drawn again once it settles', async (_name, change) => {
        const drop = jest.spyOn(page.graph.readingAidService, 'handleBaseStyleChanging');
        const draw = jest.spyOn(page.graph.readingAidService, 'handleLayoutSettled');

        change();
        expect(drop).toHaveBeenCalledTimes(1);
        expect(draw).not.toHaveBeenCalled();

        await jest.advanceTimersByTimeAsync(1000);
        expect(draw).toHaveBeenCalledTimes(1);
    });

    it('a size dragged through many values sends one layoutSettled, after the last', async () => {
        for (const size of [18, 19, 20, 21]) {
            page.graph.flutter.sendSetFontSize(size);
            await jest.advanceTimersByTimeAsync(50);
        }
        expect(page.listSentOf('layoutSettled')).toHaveLength(0);

        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toHaveLength(1);
    });

    it.each([
        ['font size', (): void => page.graph.flutter.sendSetFontSize(16)],
        ['line height', (): void => page.graph.flutter.sendSetLineHeightScale(1)],
        ['justification', (): void => page.graph.flutter.sendSetJustified(false)],
    ])('a %s the reader already has changes nothing', async (_name, change) => {
        const doc = page.createSectionDocument();
        reportLoadedDocuments([doc]);

        change();
        await jest.advanceTimersByTimeAsync(1000);

        expect(readRootVariable(doc, '--reader-font-size')).toBe('');
        expect(page.listSentOf('layoutSettled')).toHaveLength(0);
    });

    it('a section in view with no window takes the reader\'s font colour, without error', async () => {
        await page.graph.flutter.sendMainAsync({});
        const inView = document.implementation.createHTMLDocument('');
        page.loadSectionInView(inView);
        const other = page.createSectionDocument();
        reportLoadedDocuments([inView, other]);
        expect(inView.defaultView).toBeNull();
        expect(page.graph.foliateReaderRepository.currentContentDoc).toBe(inView);

        expect(() => page.graph.flutter.sendSetFontColor(FONT_COLOR)).not.toThrow();

        expect(readRootVariable(other, '--reader-font-color')).toBe(FONT_COLOR);
    });
});
