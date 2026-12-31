import { WideContentShrinkService } from '@src/features/wide-content/domain/services/WideContentShrinkService';
import { WideContentKindEnum } from '@src/features/wide-content/domain/entities/WideContentKindEnum';
import { WideContentOpenLabelsEntity } from '@src/features/wide-content/domain/entities/WideContentOpenLabelsEntity';
import { FakeWideContentDocumentRepository, FakeWideTable } from '../../../../support/FakeWideContentDocumentRepository';

/**
 * `WideContentShrinkService`: how small a table wider than the page is made.
 * The page is 100 px long unless a test says otherwise.
 *
 * Techniques: boundary value (what counts as fitting, as loose, as hopeless),
 * state transition (a section laid out, then resized), equivalence partitioning
 * (fits, too wide, can't be helped).
 */
describe('WideContentShrinkService', () => {
    const relayoutDocument = jest.fn<void, [Document]>();
    const host = {
        listenOpenLabels: jest.fn<void, [(labels: WideContentOpenLabelsEntity) => void]>(),
        sendWideContentClick: jest.fn(),
    };
    let isFixedLayout: boolean;
    let isLayoutSettling: boolean;
    let loadedDocuments: Document[];
    let overlayer: object | undefined;
    let service: WideContentShrinkService;
    let repository: FakeWideContentDocumentRepository;

    /** Lays out a section that holds [tables]. */
    function layOut(...tables: FakeWideTable[]): void {
        repository = new FakeWideContentDocumentRepository(tables);
        service = new WideContentShrinkService(repository, host, {
            isFixedLayoutDocument: () => isFixedLayout,
            get isLayoutSettling() { return isLayoutSettling; },
            getAllLoadedContents: () => loadedDocuments.map((doc) => ({ doc, overlayer })),
            relayoutDocument,
        } as never);
        service.onSectionLaidOut(document);
    }

    function resize(): void {
        relayoutDocument.mockClear();
        repository.appliedRatios.length = 0;
        repository.layoutListeners.forEach((listener) => listener.onDocumentLayoutChanged(document));
    }

    beforeEach(() => {
        isFixedLayout = false;
        isLayoutSettling = false;
        loadedDocuments = [document];
        overlayer = undefined;
        relayoutDocument.mockClear();
        host.listenOpenLabels.mockClear();
    });

    describe('the badges of what is shrunk', () => {
        const other = document.implementation.createHTMLDocument('');

        it('are drawn once the section has its overlayer, after the pages are counted again', () => {
            loadedDocuments = [other, document];
            const table = new FakeWideTable(60);
            layOut(table);
            expect(repository.drawBadges).not.toHaveBeenCalled();

            overlayer = {};
            table.scaled = 200;
            resize();

            expect(repository.drawBadges.mock.calls).toEqual([[document, overlayer, null]]);
            expect(relayoutDocument.mock.invocationCallOrder[0])
                .toBeLessThan(repository.drawBadges.mock.invocationCallOrder[0]);
        });

        it('are drawn again when nothing was shrunk anew, as the text may have another colour', () => {
            overlayer = {};
            layOut(new FakeWideTable(60));
            resize();

            expect(repository.drawBadges).toHaveBeenCalledTimes(2);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('go by the labels the host sent', () => {
            overlayer = {};
            layOut(new FakeWideTable(200));
            const labels = new WideContentOpenLabelsEntity('a formula', 'a table');

            host.listenOpenLabels.mock.calls[0][0](labels);
            resize();

            expect(repository.drawBadges.mock.lastCall).toEqual([document, overlayer, labels]);
        });

        it('wait until the layout settles', () => {
            overlayer = {};
            isLayoutSettling = true;
            layOut(new FakeWideTable(200));
            expect(repository.drawBadges).not.toHaveBeenCalled();

            isLayoutSettling = false;
            service.handleLayoutSettled();

            expect(repository.drawBadges).toHaveBeenCalledTimes(1);
        });

        it('are left out of a document the reader no longer has', () => {
            overlayer = {};
            loadedDocuments = [other];
            layOut(new FakeWideTable(200));

            expect(repository.drawBadges).not.toHaveBeenCalled();
        });
    });

    it('a table the book makes wider than its text needs is narrowed to the page, at its own size', () => {
        const table = new FakeWideTable(60, 0, 300);

        layOut(table);

        expect(table.isLimited).toBe(true);
        expect(repository.appliedRatios).toEqual([[1]]);
        expect(repository.appliedAvailable).toEqual([100]);
        expect(relayoutDocument.mock.calls).toEqual([[document]]);
    });

    it('a table with more text than fits is narrowed first, then shrunk only as far as its text needs', () => {
        const table = new FakeWideTable(200, 0, 900);

        layOut(table);

        expect(repository.appliedRatios).toEqual([[1], [expect.closeTo(0.4975, 6)]]);
    });

    it('a table twice as wide as the page is shrunk to just inside it, and the pages are counted again', () => {
        const table = new FakeWideTable(200);

        layOut(table);

        expect(table.ratio).toBeCloseTo(0.4975, 6);
        expect(repository.appliedRatios).toHaveLength(2);
        expect(repository.appliedAvailable).toEqual([100, 100]);
        expect(relayoutDocument.mock.calls).toEqual([[document]]);
    });

    it('a formula has no widths to give way, so it is shrunk at once', () => {
        const formula = new FakeWideTable(200);
        formula.kind = WideContentKindEnum.Formula;

        layOut(formula);

        expect(repository.appliedRatios).toEqual([[expect.closeTo(0.4975, 6)]]);
    });

    it('a table that fits is left alone, up to half a pixel over', () => {
        const [narrow, over] = [new FakeWideTable(40), new FakeWideTable(100.5)];

        layOut(narrow, over);

        expect(repository.appliedRatios).toEqual([]);
        expect(relayoutDocument).not.toHaveBeenCalled();
    });

    it('a table more than half a pixel over is shrunk', () => {
        const table = new FakeWideTable(100.6);

        layOut(table);

        expect(table.ratio).toBeLessThan(1);
    });

    it('only the tables that are too wide are shrunk, each by its own ratio', () => {
        const tables = [new FakeWideTable(200), new FakeWideTable(50), new FakeWideTable(400)];

        layOut(...tables);

        expect(tables.map(({ ratio }) => ratio)).toEqual([
            expect.closeTo(0.4975, 6), 1, expect.closeTo(0.24875, 6),
        ]);
    });

    it('a table with parts that do not shrink is brought in over several passes', () => {
        const table = new FakeWideTable(200, 20);

        layOut(table);

        expect(repository.appliedRatios.length).toBeGreaterThan(1);
        expect(table.scaled * table.ratio + table.fixed).toBeLessThanOrEqual(100.5);
        expect(relayoutDocument).toHaveBeenCalledTimes(1);
    });

    it('a table still far too wide after four passes gets its own size back', () => {
        const table = new FakeWideTable(100, 200);

        layOut(table);

        expect(repository.appliedRatios).toHaveLength(5);
        expect(repository.restoredTables).toEqual([table]);
        expect(table.ratio).toBe(1);
        expect(table.isLimited).toBe(false);
    });

    it('the pages are not counted again for a table that got its own size back', () => {
        layOut(new FakeWideTable(100, 200));

        expect(relayoutDocument).not.toHaveBeenCalled();
    });

    it('a table whose fixed part leaves little room is shrunk until it fits', () => {
        // Were all of it taken to shrink, five passes would leave each far too wide.
        const tables = [new FakeWideTable(100, 68), new FakeWideTable(160, 80), new FakeWideTable(900, 95)];

        layOut(...tables);

        tables.forEach((table) => {
            expect(table.ratio).toBeLessThan(1);
            expect(table.contentLength).toBeCloseTo(99.5, 6);
        });
        expect(repository.appliedRatios).toHaveLength(3);
    });

    it('a table with a part up to a twentieth wider than the page stays shrunk; one with more does not', () => {
        const [kept, given] = [new FakeWideTable(4, 101), new FakeWideTable(4, 106)];

        layOut(kept, given);

        expect(kept.ratio).toBeLessThan(1);
        expect(given.ratio).toBe(1);
        expect(given.isLimited).toBe(false);
    });

    it('a table exactly a twentieth over the page after four passes stays shrunk', () => {
        const table = new FakeWideTable(0, 105);

        layOut(table);

        expect(table.ratio).toBeLessThan(1);
    });

    it('a table with no size, or on a page with none, is left alone', () => {
        layOut(new FakeWideTable(0));
        expect(repository.appliedRatios).toEqual([]);

        repository = new FakeWideContentDocumentRepository([new FakeWideTable(200)]);
        repository.available = 0;
        new WideContentShrinkService(repository, host, {
            isFixedLayoutDocument: () => false,
            getAllLoadedContents: () => [],
            relayoutDocument,
        } as never).onSectionLaidOut(document);
        expect(repository.appliedRatios).toEqual([]);
    });

    it('a fixed-layout page is never touched', () => {
        isFixedLayout = true;

        layOut(new FakeWideTable(200));

        expect(repository.appliedRatios).toEqual([]);
        expect(repository.layoutListeners).toEqual([]);
    });

    describe('when the section changes size', () => {
        it('nothing happens while every table still fits', () => {
            layOut(new FakeWideTable(200));

            resize();

            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('a narrower page shrinks a table further, from the size it has', () => {
            const table = new FakeWideTable(200);
            layOut(table);

            repository.available = 50;
            resize();

            expect(table.ratio).toBeCloseTo(0.24875, 6);
            expect(relayoutDocument.mock.calls).toEqual([[document]]);
        });

        it('a table shrunk after its text got longer goes on from the size it has', () => {
            const table = new FakeWideTable(200);
            layOut(table);

            table.scaled = 400;
            resize();

            expect(repository.restoredTables).toEqual([]);
            expect(repository.appliedRatios).toEqual([[expect.closeTo(0.24875, 6)]]);
            expect(relayoutDocument).toHaveBeenCalledTimes(1);
        });

        it('a narrowed table is as wide as the book has it again once the page has room', () => {
            const table = new FakeWideTable(60, 0, 300);
            layOut(table);

            repository.available = 400;
            resize();

            expect(table.isLimited).toBe(false);
            expect(relayoutDocument).toHaveBeenCalledTimes(1);
        });

        it('a narrowed table on a page of another width is narrowed to that one', () => {
            const table = new FakeWideTable(60, 0, 300);
            layOut(table);

            repository.available = 200;
            resize();

            expect(table.isLimited).toBe(true);
            expect(repository.appliedAvailable).toEqual([100, 200]);
            expect(relayoutDocument).toHaveBeenCalledTimes(1);
        });

        it('a table with half a pixel more room is left alone; one with a little more starts over', () => {
            const table = new FakeWideTable(60, 0, 300);
            layOut(table);

            repository.available = 100.5;
            resize();
            expect(repository.restoredTables).toEqual([]);

            repository.available = 101;
            resize();
            expect(repository.restoredTables).toEqual([table]);
        });

        it('a table hidden for a while, on a page with other room, is not touched', () => {
            const table = new FakeWideTable(200);
            layOut(table);

            table.scaled = 0;
            repository.available = 1;
            resize();

            expect(repository.restoredTables).toEqual([]);
        });

        it('a wider page lets a table grow, to its own size at most', () => {
            const [table, small] = [new FakeWideTable(200), new FakeWideTable(110)];
            layOut(table, small);

            repository.available = 150;
            resize();

            expect(table.ratio).toBeCloseTo(0.74625, 6);
            expect(small.ratio).toBe(1);
            expect(small.isLimited).toBe(false);
        });

        it('a shrunk table that is hidden for a while keeps its size', () => {
            const table = new FakeWideTable(200);
            layOut(table);
            const { ratio } = table;

            table.scaled = 0;
            resize();

            expect(table.ratio).toBe(ratio);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('a table that fills 98 % of the page is not made larger; one below that is', () => {
            const [filling, loose] = [new FakeWideTable(200), new FakeWideTable(200)];
            layOut(filling, loose);

            filling.ratio = 0.49;
            loose.ratio = 0.489;
            resize();

            expect(filling.ratio).toBe(0.49);
            expect(loose.ratio).toBeCloseTo(0.4975, 6);
        });

        it('a table with parts that do not grow is brought up to the page over several passes', () => {
            const table = new FakeWideTable(200, 20);
            layOut(table);

            table.ratio = 0.1;
            resize();

            expect(repository.appliedRatios).toHaveLength(4);
            expect(table.scaled * table.ratio + table.fixed).toBeGreaterThan(96);
        });

        it('the last pass makes nothing larger', () => {
            const table = new FakeWideTable(200, 60);
            layOut(table);

            table.ratio = 0.01;
            resize();

            // A fifth one would still have more than a fiftieth of the page to fill.
            expect(repository.appliedRatios).toHaveLength(4);
        });

        it.each([
            ['stays a little too wide', 104],
            ['got its own size back', 300],
        ])('a table no size makes fit, which %s, is not worked on again', (_name, fixed) => {
            const table = new FakeWideTable(100, fixed);
            layOut(table);
            const { ratio } = table;

            resize();

            expect(table.ratio).toBe(ratio);
            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('a table no size made fit is worked on again once its room changes', () => {
            const table = new FakeWideTable(100, 200);
            layOut(table);

            repository.available = 250;
            resize();

            expect(table.ratio).toBeLessThan(1);
        });

        it('a table measured at another font size gets its own size back first, and is shrunk from there', () => {
            const table = new FakeWideTable(200);
            layOut(table);

            table.isOutdated = true;
            table.scaled = 400;
            resize();

            expect(repository.restoredTables).toEqual([table]);
            expect(repository.appliedRatios).toEqual([[1], [expect.closeTo(0.24875, 6)]]);
            expect(relayoutDocument).toHaveBeenCalledTimes(1);
        });

        it('a table that fits at its new font size has its pages counted again too', () => {
            const table = new FakeWideTable(200);
            layOut(table);

            table.isOutdated = true;
            table.scaled = 80;
            resize();

            expect(repository.restoredTables).toEqual([table]);
            expect(repository.appliedRatios).toEqual([]);
            expect(table.isLimited).toBe(false);
            expect(relayoutDocument).toHaveBeenCalledTimes(1);
        });
    });

    it('a table given its own size back is fitted again, though it measures as it did the last time', () => {
        // Its book size at the new text size is as long as it was left at the old one.
        const table = new FakeWideTable(0, 101);
        layOut(table);
        expect(table.ratio).toBeLessThan(1);
        const { ratio } = table;

        table.isOutdated = true;
        resize();

        expect(repository.restoredTables).toEqual([table]);
        expect(table.isLimited).toBe(true);
        expect(table.ratio).toBeCloseTo(ratio, 6);
    });

    describe('while the layout is settling, as when a slider is dragged', () => {
        /** One more frame of the drag. */
        function drag(): void {
            isLayoutSettling = true;
            resize();
        }

        function settle(): void {
            isLayoutSettling = false;
            relayoutDocument.mockClear();
            repository.appliedRatios.length = 0;
            service.handleLayoutSettled();
        }

        it('a shrunk table that fills the page is left as it is, whatever the text size', () => {
            const table = new FakeWideTable(200);
            layOut(table);

            table.setTextSize(1.5);
            drag();

            expect(repository.appliedRatios).toEqual([]);
            expect(repository.restoredTables).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('a table that gets too wide is held to the page first, then shrunk, and the pages counted again once', () => {
            const table = new FakeWideTable(90);
            layOut(table);

            table.setTextSize(2);
            drag();

            expect(repository.appliedRatios).toEqual([[1], [expect.closeTo(99.5 / 180, 6)]]);
            expect(repository.appliedAvailable).toEqual([100, 100]);
            expect(relayoutDocument.mock.calls).toEqual([[document]]);
        });

        it('a table the book makes too wide on the way is only held to the page, and follows the text size', () => {
            const table = new FakeWideTable(40);
            layOut(table);

            table.declared = 130;
            table.setTextSize(1.3);
            drag();
            expect(repository.appliedRatios).toEqual([[1]]);
            expect(relayoutDocument).toHaveBeenCalledTimes(1);

            table.setTextSize(1.5);
            drag();
            expect(repository.appliedRatios).toEqual([]);
            expect(table.contentLength).toBe(60);
        });

        it('a formula that gets too wide has nothing to hold first', () => {
            const formula = new FakeWideTable(90);
            formula.kind = WideContentKindEnum.Formula;
            layOut(formula);

            formula.setTextSize(2);
            drag();

            expect(repository.appliedRatios).toEqual([[expect.closeTo(99.5 / 180, 6)]]);
        });

        it('a shrunk table is at its own size again once the text around it is that small', () => {
            const table = new FakeWideTable(200);
            layOut(table);

            table.setTextSize(0.4975);
            drag();
            expect(repository.appliedRatios).toEqual([[1]]);
            expect(table.contentLength).toBeCloseTo(99.5, 6);

            drag();
            expect(repository.appliedRatios).toEqual([]);

            table.setTextSize(0.3);
            drag();
            expect(repository.appliedRatios).toEqual([]);
            expect(table.contentLength).toBeCloseTo(60, 6);
        });

        it('a shrunk table is not made larger than the text around it asks for, nor than when it was read', () => {
            const [small, large] = [new FakeWideTable(200), new FakeWideTable(200)];
            layOut(small, large);

            small.setTextSize(0.6);
            large.setTextSize(2);
            repository.available = 500;
            drag();

            expect(small.ratio).toBeCloseTo(0.6, 6);
            expect(large.ratio).toBe(1);
        });

        it('a table that was only narrowed follows the text size by itself', () => {
            const table = new FakeWideTable(40, 0, 300);
            layOut(table);

            table.setTextSize(1.5);
            drag();

            expect(repository.appliedRatios).toEqual([]);
            expect(table.contentLength).toBe(60);
        });

        it('a narrowed table with a text size of its own keeps it', () => {
            const table = new FakeWideTable(40, 0, 300);
            table.followsText = false;
            layOut(table);

            [1.5, 2, 0.5].forEach((size) => {
                table.setTextSize(size);
                drag();
                expect(table.contentLength).toBe(40);
            });
        });

        it('a narrowed table that gets too wide at the new text size is shrunk', () => {
            const table = new FakeWideTable(80, 0, 300);
            layOut(table);

            table.setTextSize(2);
            drag();

            expect(repository.appliedRatios).toEqual([[expect.closeTo(99.5 / 160, 6)]]);
            expect(relayoutDocument).toHaveBeenCalledTimes(1);

            // Shrunk now, it no longer follows the text size.
            table.setTextSize(3);
            drag();
            expect(repository.appliedRatios).toEqual([]);
        });

        it('a table shrunk on the way follows the text size again once it is at its own size', () => {
            const table = new FakeWideTable(200, 0, 300);
            layOut(table);

            table.setTextSize(0.25);
            drag();
            table.setTextSize(0.3);
            drag();

            expect(table.ratio).toBe(1);
            expect(table.contentLength).toBeCloseTo(60, 6);
        });

        it('a table no size makes fit is left alone, whatever the text size', () => {
            const table = new FakeWideTable(100, 200);
            layOut(table);

            drag();
            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();

            // Nothing holds it to the page, so it follows the text size by itself.
            table.setTextSize(1.5);
            drag();
            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('a table left a little too wide once it settled is not adjusted, or it would never settle', () => {
            // Each pass gains less than the last two lengths promise, so one more would still gain something.
            const table = new FakeWideTable(0);
            Object.defineProperty(table, 'contentLength', { get: () => 100.6 + 100 * table.ratio ** 4 });
            layOut(table);
            expect(repository.measure(table.element).length).toBeGreaterThan(100.5);
            expect(table.isLimited).toBe(true);

            drag();
            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();

            // It is adjusted once the text size changes.
            table.setTextSize(1.5);
            drag();
            expect(repository.appliedRatios).toHaveLength(1);
        });

        it('a table left a little too wide is adjusted at another text size', () => {
            const table = new FakeWideTable(4, 101);
            layOut(table);

            table.setTextSize(0.01);
            drag();

            expect(repository.appliedRatios).toEqual([[1], [expect.any(Number)]]);
        });

        it('a table with a part wider than the page is shrunk once, not smaller and smaller', () => {
            const table = new FakeWideTable(20, 60);
            layOut(table);

            repository.available = 50;
            drag();
            expect(repository.appliedRatios).toEqual([[1], [expect.closeTo(49.75 / 80, 6)]]);

            drag();
            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('a table with a fixed part that fits is brought to the page in the next go', () => {
            const table = new FakeWideTable(60, 40);
            layOut(table);

            repository.available = 50;
            drag();
            drag();

            expect(table.contentLength).toBeCloseTo(49.75, 6);
        });

        it('a table is shrunk as if all of it did when the text around it changed since the last time', () => {
            const table = new FakeWideTable(60, 40);
            layOut(table);
            repository.available = 50;
            drag();
            const { ratio, contentLength } = table;

            table.setTextSize(1.1);
            drag();

            expect(table.ratio).toBeCloseTo((ratio * 49.75) / contentLength, 6);
        });

        it('a table that got longer though it was shrunk is shrunk on', () => {
            const table = new FakeWideTable(60, 40);
            layOut(table);
            repository.available = 50;
            drag();
            const { ratio } = table;

            table.fixed = 90;
            const { contentLength } = table;
            drag();

            expect(table.ratio).toBeCloseTo((ratio * 49.75) / contentLength, 6);
        });

        it.each([
            ['half a pixel', 0.5, 0],
            ['a little more', 0.6, 1],
        ])('a table the last shrink made %s shorter is shrunk again only if that was a gain', (_name, shorter, times) => {
            const table = new FakeWideTable(0, 52);
            layOut(table);
            repository.available = 50;
            drag();

            // Another text size, so its lengths don't tell what of it shrinks.
            table.fixed -= shorter;
            table.setTextSize(1.1);
            drag();

            expect(repository.appliedRatios).toHaveLength(times);
        });

        it('a table that got stuck still grows with the room there is', () => {
            const table = new FakeWideTable(0, 90);
            layOut(table);
            repository.available = 50;
            drag();
            drag();

            repository.available = 200;
            drag();

            expect(table.ratio).toBe(1);
        });

        it('what a drag remembers of a table is forgotten once it settled', () => {
            const table = new FakeWideTable(0, 90);
            layOut(table);
            repository.available = 50;
            drag();
            settle();
            // The page is wide again, then narrow in the next drag.
            repository.available = 100;
            settle();
            repository.available = 50;

            drag();

            expect(repository.appliedRatios).toEqual([[1], [expect.closeTo(49.75 / 90, 6)]]);
        });

        it('a table with no size keeps its ratio', () => {
            const table = new FakeWideTable(200);
            layOut(table);

            table.scaled = 0;
            drag();

            expect(repository.appliedRatios).toEqual([]);
        });

        it('once it settled, a table starts over from the size the book has at the new text size', () => {
            const table = new FakeWideTable(200);
            layOut(table);
            table.setTextSize(2);
            drag();

            settle();

            expect(repository.restoredTables).toEqual([table]);
            expect(repository.appliedRatios).toEqual([[1], [expect.closeTo(0.24875, 6)]]);
            expect(relayoutDocument.mock.calls).toEqual([[document]]);
        });

        it('once it settled, a table adjusted on the way starts over, though the text size is the old one again', () => {
            const table = new FakeWideTable(90);
            layOut(table);
            table.scaled = 200;
            drag();

            settle();

            expect(repository.restoredTables).toEqual([table]);
            expect(repository.appliedRatios).toEqual([[1], [expect.closeTo(0.4975, 6)]]);
        });

        describe('once it settled, a formula', () => {
            function layOutFormula(scaled: number): FakeWideTable {
                const formula = new FakeWideTable(scaled);
                formula.kind = WideContentKindEnum.Formula;
                layOut(formula);
                return formula;
            }

            it('longer than a line goes on from the size it is drawn at, and nothing is laid out again', () => {
                const formula = layOutFormula(200);
                formula.setTextSize(2);
                drag();

                settle();

                expect(repository.rebasedFormulas.at(-1)).toEqual([formula.element]);
                expect(formula.ratio).toBeCloseTo(0.24875, 6);
                expect(repository.restoredTables).toEqual([]);
                expect(repository.appliedRatios).toEqual([]);
                expect(relayoutDocument).not.toHaveBeenCalled();
            });

            it('that got too long on the way keeps the size it got then', () => {
                const formula = layOutFormula(90);
                formula.setTextSize(2);
                drag();
                expect(formula.contentLength).toBeCloseTo(99.5, 6);

                settle();

                expect(repository.restoredTables).toEqual([]);
                expect(repository.appliedRatios).toEqual([]);
                expect(relayoutDocument).not.toHaveBeenCalled();
            });

            it('that would fit on a line of its own starts over from the size the book has', () => {
                const formula = layOutFormula(100.6);
                repository.lineLength = 101;

                formula.setTextSize(1.0001);
                settle();
                expect(repository.restoredTables).toEqual([formula]);
                expect(repository.rebasedFormulas).toEqual([]);
                expect(formula.contentLength).toBeCloseTo(99.5, 6);
            });

            /** One 64 px long at half its size, in text [textSize] as large as it was, on a line of [lineLength]. */
            function settleHalved(textSize: number, lineLength: number): FakeWideTable {
                const formula = layOutFormula(128);
                formula.ratio = 0.5;
                repository.available = 64;
                repository.lineLength = lineLength;
                formula.setTextSize(textSize);
                settle();
                return formula;
            }

            it('half a pixel longer than a line may still fit on one; any longer does not', () => {
                const fitting = settleHalved(64.5 / 128, 64);
                expect(repository.restoredTables).toEqual([fitting]);
                expect(repository.rebasedFormulas).toEqual([]);

                const long = settleHalved(65 / 128, 64);
                expect(repository.restoredTables).toEqual([]);
                expect(repository.rebasedFormulas).toEqual([[long.element]]);
            });

            it('that fills less than 98 % of its line starts over, as it may get more room elsewhere', () => {
                const filling = settleHalved(2, 64 / 0.98);
                expect(repository.restoredTables).toEqual([]);
                expect(repository.rebasedFormulas).toEqual([[filling.element]]);

                const loose = settleHalved(2, 65.4);
                expect(repository.restoredTables).toEqual([loose]);
                expect(repository.rebasedFormulas).toEqual([]);
            });

            it('on a longer line than before, as on a turned device, starts over', () => {
                const formula = layOutFormula(300);
                // It still stands behind the words before it, with some of the line left.
                repository.available = 120;
                repository.lineLength = 200;

                settle();

                expect(repository.restoredTables).toEqual([formula]);
            });

            it('that is not drawn smaller is not worked on, however long', () => {
                const formula = layOutFormula(80);
                formula.scaled = 100.4;

                settle();

                expect(repository.rebasedFormulas).toEqual([]);
                expect(repository.appliedRatios).toEqual([]);
            });

            it('with other room than before is brought to it from the size it has', () => {
                const formula = layOutFormula(200);
                repository.available = 80;

                settle();

                expect(repository.restoredTables).toEqual([]);
                expect(repository.appliedRatios).toEqual([[expect.closeTo(0.398, 6)]]);
                expect(formula.contentLength).toBeCloseTo(79.6, 6);
                expect(relayoutDocument).toHaveBeenCalledTimes(1);
            });

            it('shrinks by one ratio whatever its lengths were before', () => {
                const formula = layOutFormula(200);
                formula.scaled = 100;
                formula.fixed = 100;

                settle();

                // A table would count the part that doesn't shrink out.
                expect(repository.appliedRatios[0]).toEqual([expect.closeTo(0.4975 * 99.5 / 149.75, 6)]);
            });
        });

        it('once it settled, every loaded section is shrunk, and has its pages counted again', () => {
            const other = document.implementation.createHTMLDocument('');
            layOut(new FakeWideTable(90));
            loadedDocuments = [document, other];
            const [shown, hidden] = [new FakeWideTable(200), new FakeWideTable(400)];
            jest.spyOn(repository, 'findContents')
                .mockImplementation(((doc: Document) => [(doc === other ? hidden : shown).element]) as never);
            repository.tables.push(shown, hidden);

            settle();

            expect([shown, hidden].map(({ ratio }) => ratio))
                .toEqual([expect.closeTo(0.4975, 6), expect.closeTo(0.24875, 6)]);
            expect(relayoutDocument.mock.calls).toEqual([[document], [other]]);
        });

        it('once it settled, a fixed-layout page is not touched', () => {
            layOut();
            repository.tables.push(new FakeWideTable(200));
            isFixedLayout = true;

            settle();

            expect(repository.appliedRatios).toEqual([]);
        });
    });
});
