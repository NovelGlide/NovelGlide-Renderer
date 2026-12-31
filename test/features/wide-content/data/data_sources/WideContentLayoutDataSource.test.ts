import { WideContentLayoutDataSource } from '@src/features/wide-content/data/data_sources/WideContentLayoutDataSource';
import { WideContentSizeEntity } from '@src/features/wide-content/domain/entities/WideContentSizeEntity';

/** A box, as `getClientRects` gives it. */
function buildRect(left: number, top: number, width: number, height: number): DOMRect {
    return {
        left, top, width, height, right: left + width, bottom: top + height,
    } as DOMRect;
}

/**
 * `WideContentLayoutDataSource`: how long a table is and how much room it has.
 * jsdom lays nothing out, so each test says where the boxes are, on a page as
 * foliate makes one: a root with padding on both sides and columns of 100 px
 * with 20 px between them, scrolled back by one page.
 *
 * Techniques: decision table (text across or down, table the same way or not,
 * direction), boundary value (where in its column a table starts).
 */
describe('WideContentLayoutDataSource', () => {
    const dataSource = new WideContentLayoutDataSource();
    let styles: Map<Element, Partial<CSSStyleDeclaration>>;
    let table: HTMLTableElement;

    /** Has the row at [index] of the table drawn in [rects]. */
    function placeRow(index: number, ...rects: DOMRect[]): void {
        table.rows[index].getClientRects = () => rects as never;
    }

    function setStyle(element: Element, style: Partial<CSSStyleDeclaration>): void {
        styles.set(element, { ...styles.get(element), ...style });
    }

    /** A page of [width] by [height] that starts at ([left], [top]). */
    function placePage(left: number, top: number, width: number, height: number): void {
        document.documentElement.getBoundingClientRect = () => buildRect(left, top, width, height);
    }

    beforeEach(() => {
        document.body.innerHTML = '<table><tr></tr><tr></tr></table>';
        table = document.querySelector('table')!;
        styles = new Map();
        const horizontal = { writingMode: 'horizontal-tb', direction: 'ltr' };
        setStyle(table, horizontal);
        setStyle(document.body, {
            ...horizontal, paddingTop: '1px', paddingBottom: '2px', paddingLeft: '3px', paddingRight: '4px',
        });
        setStyle(document.documentElement, {
            paddingTop: '30px', paddingBottom: '40px', paddingLeft: '10px', paddingRight: '15px',
            columnWidth: '100px', columnGap: '20px',
        });
        jest.spyOn(window, 'getComputedStyle')
            .mockImplementation((element) => styles.get(element) as CSSStyleDeclaration);
        // One column of 100 px between the paddings.
        placePage(-120, 0, 125, 600);
        placeRow(0);
        placeRow(1);
    });

    afterEach(() => {
        jest.restoreAllMocks();
        document.body.replaceChildren();
        Reflect.deleteProperty(document.documentElement, 'getBoundingClientRect');
    });

    it('a table at the start of its page has the whole page', () => {
        placeRow(0, buildRect(10, 0, 250, 20));

        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(250, 100, 100));
    });

    it('a table set in has what is left of the page, on whichever page it is', () => {
        placeRow(0, buildRect(130 + 25, 0, 250, 20));
        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(250, 75, 100));

        placeRow(0, buildRect(-110 + 25 - 240, 0, 250, 20));
        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(250, 75, 100));
    });

    it('where the page itself starts makes no difference', () => {
        placePage(-113, 0, 125, 600);
        placeRow(0, buildRect(-103 + 25, 0, 250, 20));

        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(250, 75, 100));
    });

    it('a table that starts between two pages has a page', () => {
        placeRow(0, buildRect(10 + 99, 0, 250, 20));
        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(250, 1, 100));

        placeRow(0, buildRect(10 + 100, 0, 250, 20));
        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(250, 100, 100));

        placeRow(0, buildRect(10 - 15, 0, 250, 20));
        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(250, 100, 100));
    });

    it('two pages side by side are two columns, as wide as the space lets them be', () => {
        placePage(0, 0, 10 + 230 + 15, 600);
        placeRow(0, buildRect(10, 0, 250, 20));

        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(250, 105, 105));
    });

    it('space for exactly two columns holds two, and a pixel less holds one', () => {
        placeRow(0, buildRect(10, 0, 250, 20));

        placePage(0, 0, 10 + 220 + 15, 600);
        expect(dataSource.measureTable(table).available).toBe(100);

        placePage(0, 0, 10 + 219 + 15, 600);
        expect(dataSource.measureTable(table).available).toBe(219);
    });

    it('a page narrower than its column is one column all the same', () => {
        placePage(0, 0, 10 + 60 + 15, 600);
        placeRow(0, buildRect(10, 0, 250, 20));

        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(250, 60, 60));
    });

    it('a table written from right to left has the room to its left', () => {
        setStyle(table, { direction: 'rtl' });
        placePage(0, 0, 125, 600);
        // Its right edge is 25 px short of the column's, at 110.
        placeRow(0, buildRect(85 - 250, 0, 250, 20));

        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(250, 75, 100));
    });

    it('the row furthest over its page counts, wherever it is in the table', () => {
        placeRow(0, buildRect(10, 0, 150, 20));
        placeRow(1, buildRect(10, 20, 180, 20));
        expect(dataSource.measureTable(table).length).toBe(180);

        placeRow(0, buildRect(10, 0, 180, 20));
        placeRow(1, buildRect(10, 20, 150, 20));
        expect(dataSource.measureTable(table).length).toBe(180);
    });

    it('a row longer than another but with more room for it counts for less', () => {
        placeRow(0, buildRect(10, 0, 110, 20));
        placeRow(1, buildRect(60, 20, 90, 20));

        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(90, 50, 100));
    });

    it('of two rows as far over, the first counts', () => {
        placeRow(0, buildRect(10, 0, 200, 20));
        placeRow(1, buildRect(60, 20, 100, 20));

        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(200, 100, 100));
    });

    it('a row split over two pages is as long as its first part', () => {
        placeRow(0, buildRect(10, 580, 150, 20), buildRect(130, 0, 150, 20));

        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(150, 100, 100));
    });

    it('a table with nothing drawn has no length', () => {
        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(0, 1, 1));
    });

    describe('in a book written down the page', () => {
        beforeEach(() => {
            setStyle(document.body, { writingMode: 'vertical-rl' });
            setStyle(document.documentElement, { columnWidth: '500px' });
            // One column of 530 px between the paddings, the page before it above.
            placePage(0, -550, 125, 600);
        });

        it('a table written the same way is as long as it is high', () => {
            setStyle(table, { writingMode: 'vertical-rl', direction: 'rtl' });
            placeRow(0, buildRect(0, -520 + 550 + 40, 20, 700));

            expect(dataSource.isAcrossPage(table)).toBe(false);
            expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(700, 490, 530));
        });

        it('a table written across has the page\'s width, and its parts on two pages add up', () => {
            placeRow(0, buildRect(0, 0, 90, 20), buildRect(0, 0, 60, 20));

            expect(dataSource.isAcrossPage(table)).toBe(true);
            expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(150, 125 - 3 - 4, 125 - 3 - 4));
        });
    });

    describe('a drawn formula', () => {
        let formula: Element;

        function placeFormula(...rects: DOMRect[]): void {
            formula.getClientRects = () => rects as never;
        }

        beforeEach(() => {
            document.body.innerHTML = '<p><math></math></p>';
            formula = document.querySelector('math')!;
            setStyle(formula, { paddingLeft: '4px', paddingRight: '6px', direction: 'ltr' });
            setStyle(document.querySelector('p')!, { direction: 'ltr' });
        });

        it('is as long as its drawing, which starts after the room at its side', () => {
            placeFormula(buildRect(10 + 20, 0, 250, 20));

            expect(dataSource.measureFormula(formula)).toEqual(new WideContentSizeEntity(240, 76, 100));
        });

        it('in text that runs to the left has the room to its left', () => {
            setStyle(document.querySelector('p')!, { direction: 'rtl' });
            placeFormula(buildRect(110 - 20 - 250, 0, 250, 20));

            expect(dataSource.measureFormula(formula)).toEqual(new WideContentSizeEntity(240, 74, 100));
        });

        it('that is hidden has no length', () => {
            placeFormula();

            expect(dataSource.measureFormula(formula)).toEqual(new WideContentSizeEntity(0, 1, 1));
        });

        it('in a vertical book has the whole page for its whole box', () => {
            setStyle(document.body, { writingMode: 'vertical-rl' });
            placeFormula(buildRect(0, 0, 90, 20), buildRect(0, 0, 60, 20));

            expect(dataSource.measureFormula(formula)).toEqual(new WideContentSizeEntity(150, 125 - 3 - 4, 125 - 3 - 4));
        });
    });

    it('a table written down a page written across has the page\'s height, and its parts add up', () => {
        setStyle(table, { writingMode: 'vertical-lr' });
        placeRow(0, buildRect(0, 0, 20, 500), buildRect(0, 0, 20, 300));

        expect(dataSource.isAcrossPage(table)).toBe(true);
        expect(dataSource.measureTable(table)).toEqual(new WideContentSizeEntity(800, 600 - 1 - 2, 600 - 1 - 2));
    });
});
