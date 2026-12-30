import { WideContentShrinkService } from '@src/features/wide-content/domain/services/WideContentShrinkService';
import { WideContentKindEnum } from '@src/features/wide-content/domain/entities/WideContentKindEnum';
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
    let isFixedLayout: boolean;
    let isLayoutSettling: boolean;
    let loadedDocuments: Document[];
    let service: WideContentShrinkService;
    let repository: FakeWideContentDocumentRepository;

    /** Lays out a section that holds [tables]. */
    function layOut(...tables: FakeWideTable[]): void {
        repository = new FakeWideContentDocumentRepository(tables);
        service = new WideContentShrinkService(repository, {
            isFixedLayoutDocument: () => isFixedLayout,
            get isLayoutSettling() { return isLayoutSettling; },
            getAllLoadedContents: () => loadedDocuments.map((doc) => ({ doc })),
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
        relayoutDocument.mockClear();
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

    it('a table within a twentieth of the page after four passes stays shrunk', () => {
        // Four passes leave the one at 104.7 px and the other at 105.03.
        const [kept, given] = [new FakeWideTable(100, 67), new FakeWideTable(100, 68)];

        layOut(kept, given);

        expect(kept.scaled * kept.ratio + kept.fixed).toBeLessThanOrEqual(105);
        expect(kept.ratio).toBeLessThan(1);
        expect(given.ratio).toBe(1);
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
        new WideContentShrinkService(repository, {
            isFixedLayoutDocument: () => false,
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

    describe('while the layout is settling, as when a slider is dragged', () => {
        /** The text around [table] is [scale] times as large as when it was held to the page. */
        function scaleText(table: FakeWideTable, scale: number): void {
            table.textScale = scale;
            table.isOutdated = scale !== 1;
        }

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

            scaleText(table, 1.5);
            drag();

            expect(repository.appliedRatios).toEqual([]);
            expect(repository.restoredTables).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('a table that gets too wide is shrunk in one go, and the pages counted again', () => {
            const table = new FakeWideTable(90);
            layOut(table);

            table.scaled = 200;
            drag();

            expect(repository.appliedRatios).toEqual([[expect.closeTo(0.4975, 6)]]);
            expect(repository.appliedAvailable).toEqual([100]);
            expect(relayoutDocument.mock.calls).toEqual([[document]]);
        });

        it('a table is never larger than its own size at the new text size', () => {
            const table = new FakeWideTable(200);
            layOut(table);

            scaleText(table, 0.25);
            drag();
            expect(table.ratio).toBe(0.25);

            drag();
            expect(repository.appliedRatios).toEqual([]);
        });

        it('a table that was only narrowed follows the text size', () => {
            const table = new FakeWideTable(40, 0, 300);
            layOut(table);

            scaleText(table, 1.5);
            drag();
            expect(repository.appliedRatios).toEqual([[1.5]]);
            expect(repository.appliedAvailable).toEqual([100, 100]);
            expect(relayoutDocument.mock.calls).toEqual([[document]]);

            scaleText(table, 1.75);
            drag();
            expect(table.ratio).toBe(1.75);

            drag();
            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('a narrowed table that gets too wide at the new text size is shrunk in the same go', () => {
            const table = new FakeWideTable(80, 0, 300);
            layOut(table);

            scaleText(table, 2);
            drag();

            expect(repository.appliedRatios).toEqual([[2], [expect.closeTo(1.24375, 6)]]);
            expect(relayoutDocument).toHaveBeenCalledTimes(1);

            // Shrunk now, it no longer follows the text size.
            scaleText(table, 3);
            drag();
            expect(repository.appliedRatios).toEqual([]);
        });

        it('a table shrunk on the way follows the text size again once it is at its own size', () => {
            const table = new FakeWideTable(200, 0, 300);
            layOut(table);

            scaleText(table, 0.25);
            drag();
            scaleText(table, 0.3);
            drag();

            expect(table.ratio).toBe(0.3);
        });

        it('a table no size makes fit is left alone, whatever the text size', () => {
            const table = new FakeWideTable(100, 200);
            layOut(table);

            drag();
            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();

            // Nothing holds it to the page, so it follows the text size by itself.
            table.scaled = 150;
            drag();
            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('a table left a little too wide once it settled is not adjusted, or it would never settle', () => {
            const table = new FakeWideTable(50, 67);
            layOut(table);
            scaleText(table, 2);
            drag();
            settle();
            expect(repository.measure(table.element).length).toBeGreaterThan(100.5);
            expect(table.isLimited).toBe(true);

            drag();

            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();
        });

        it('a table left a little too wide is adjusted at another text size', () => {
            const table = new FakeWideTable(100, 67);
            layOut(table);

            scaleText(table, 1.5);
            drag();

            expect(repository.appliedRatios).toHaveLength(1);
        });

        it('a table with a part wider than the page stops getting smaller once that makes it no shorter', () => {
            const table = new FakeWideTable(20, 60);
            layOut(table);

            repository.available = 50;
            const lengths = Array.from({ length: 30 }, () => {
                drag();
                return repository.measure(table.element).length;
            });

            expect(repository.appliedRatios).toEqual([]);
            expect(relayoutDocument).not.toHaveBeenCalled();
            expect(table.ratio).toBeGreaterThan(0.01);
            expect(lengths.at(-1)).toBeLessThan(62);
        });

        it.each([
            ['half a pixel shorter', 0.5, 0],
            ['a little more than that', 0.6, 1],
        ])('a table the last adjustment made %s is adjusted again only if that helped', (_name, shorter, times) => {
            const table = new FakeWideTable(0, 90);
            layOut(table);
            repository.available = 50;
            drag();

            table.fixed -= shorter;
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

            expect(repository.appliedRatios).toHaveLength(1);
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
            scaleText(table, 2);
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
