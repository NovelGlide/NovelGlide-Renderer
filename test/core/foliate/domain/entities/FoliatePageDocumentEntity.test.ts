import { FoliatePageDocumentEntity } from '@src/core/foliate/domain/entities/FoliatePageDocumentEntity';

/** Techniques: boundary values along a column's edges, over the three ways columns follow one another. */
describe('FoliatePageDocumentEntity', () => {
    /** Page 2 of a spread of two columns, 100 px each: columns 2 and 3. */
    function buildSpread(rightEdge: number | null = null): FoliatePageDocumentEntity {
        return new FoliatePageDocumentEntity(document, 0, 2, 3, 100, false, rightEdge, -190, 20, 1);
    }

    it.each([
        { name: 'inside a column', left: 210, width: 80, column: 2 },
        { name: 'hanging a little over the edge before', left: 198, width: 50, column: 2 },
        { name: 'as long as one and hanging over the edge before', left: 198, width: 100, column: 2 },
        { name: 'from edge to edge', left: 300, width: 100, column: 3 },
        { name: 'longer than a column, by where it starts', left: 200, width: 250, column: 2 },
    ])('a box is in the column of its middle: $name', ({ left, width, column }) => {
        expect(buildSpread().findColumn(new DOMRect(left, 0, width, 10))).toBe(column);
    });

    it('counts columns from the right where they run that way', () => {
        // The section is 600 px wide, so its columns start at 600, 500, 400…
        expect(buildSpread(600).findColumn(new DOMRect(310, 0, 80, 10))).toBe(2);
        expect(buildSpread(600).findColumn(new DOMRect(510, 0, 80, 10))).toBe(0);
    });

    it('counts columns downward in vertical text', () => {
        const page = new FoliatePageDocumentEntity(document, 0, 1, 1, 100, true, null, 0, 0, 1);

        expect(page.findColumn(new DOMRect(900, 110, 10, 80))).toBe(1);
    });

    it('a file laid out as one page is one column, wherever the box is', () => {
        const page = new FoliatePageDocumentEntity(document, 0, 0, 0, Infinity, false, null, 10, 20, 0.5);

        expect(page.findColumn(new DOMRect(0, 0, 10, 10))).toBe(0);
        expect(page.findColumn(new DOMRect(5000, 0, 10, 10))).toBe(0);
        expect([page.toScreenX(100), page.toScreenY(100)]).toEqual([60, 70]);
    });

    it.each([
        { name: 'before the page', left: 0, width: 199, isOnPage: false },
        { name: 'from before it into it', left: 0, width: 201, isOnPage: true },
        { name: 'on it', left: 350, width: 10, isOnPage: true },
        { name: 'from it past its end', left: 399, width: 300, isOnPage: true },
        { name: 'after it', left: 400, width: 10, isOnPage: false },
    ])('knows whether a box is on the page: $name', ({ left, width, isOnPage }) => {
        expect(buildSpread().hasPartOf(new DOMRect(left, 0, width, 10))).toBe(isOnPage);
    });

    it('knows it where the columns run from the right too', () => {
        // Columns 2 and 3 are from 400 to 200.
        expect([450, 350].map((left) => buildSpread(600).hasPartOf(new DOMRect(left, 0, 40, 10)))).toEqual([false, true]);
    });

    it('shows the columns from its first to its last', () => {
        expect([1, 2, 3, 4].map((column) => buildSpread().hasColumn(column)))
            .toEqual([false, true, true, false]);
    });
});
