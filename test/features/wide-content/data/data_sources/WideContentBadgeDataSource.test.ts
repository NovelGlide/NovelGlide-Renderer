import { WideContentBadgeDataSource } from '@src/features/wide-content/data/data_sources/WideContentBadgeDataSource';

/**
 * `WideContentBadgeDataSource`: where the badge of a table or a formula is, and how it looks.
 *
 * Techniques: boundary value (the room above, the badge's edges), decision
 * table (vertical or not, room or not), equivalence partitioning.
 */
describe('WideContentBadgeDataSource', () => {
    const dataSource = new WideContentBadgeDataSource();
    const styles = new Map<Element, Partial<CSSStyleDeclaration>>();
    let table: Element;

    function place(content: Element, ...rects: DOMRect[]): void {
        content.getClientRects = () => rects as never;
    }

    /** Where the badge of [content] is drawn; null when none is. */
    function readPlace(content: Element): string | null {
        return dataSource.draw(content).querySelector('path')?.getAttribute('transform') ?? null;
    }

    beforeEach(() => {
        document.body.innerHTML = '<table></table><math class="reader-formula"></math>';
        table = document.querySelector('table')!;
        styles.clear();
        styles.set(document.documentElement, { columnGap: '60px' });
        styles.set(document.body, { writingMode: 'horizontal-tb', color: 'rgb(1, 2, 3)' });
        styles.set(table, { color: 'white', paddingRight: '7px' });
        jest.spyOn(window, 'getComputedStyle')
            .mockImplementation((element) => styles.get(element) as CSSStyleDeclaration);
    });

    afterEach(() => {
        jest.restoreAllMocks();
        document.body.replaceChildren();
    });

    it('stands above the content, its right edge on the content\'s, in the colour of the text around it', () => {
        place(table, new DOMRect(30, 100, 300, 50));

        const group = dataSource.draw(table);

        expect(readPlace(table)).toBe('translate(312 81)');
        expect(group.getAttribute('fill')).toBe('rgb(1, 2, 3)');
        expect(group.getAttribute('fill-opacity')).toBe('0.6');
        const badge = group.querySelector('path')!;
        // The arrows are holes in the square.
        expect(badge.getAttribute('fill-rule')).toBe('evenodd');
        expect(badge.getAttribute('d')).toMatch(/^M5 0h8a5 .*zM13\.875 8\.458v.*5\.417z$/);
    });

    it('is where the content starts when that is split over pages', () => {
        place(table, new DOMRect(30, 100, 300, 50), new DOMRect(430, 0, 300, 50));

        expect(readPlace(table)).toBe('translate(312 81)');
    });

    it('leaves out the room a drawn formula has beside its ink', () => {
        const formula = document.querySelector('math')!;
        styles.set(formula, { paddingRight: '4px' });
        place(formula, new DOMRect(30, 100, 300, 50));

        expect(readPlace(formula)).toBe('translate(308 81)');
    });

    it('of content that is not shown is nowhere', () => {
        place(table);

        expect(dataSource.draw(table).childElementCount).toBe(0);
        expect(dataSource.isAt(table, 0, 0)).toBe(false);
    });

    it.each([
        ['just enough room above', 19, '60px', 'translate(312 0)'],
        ['too little room above', 18, '60px', 'translate(331 0)'],
        ['none, at the top of the page', 0, '60px', 'translate(331 0)'],
        ['none, and a narrow margin beside it', 0, '20px', 'translate(322 0)'],
    ])('with %s', (_, top, columnGap, expected) => {
        styles.set(document.documentElement, { columnGap });
        place(table, new DOMRect(30, top, 300, 50));

        expect(readPlace(table)).toBe(expected);
    });

    it.each([
        ['room for it', '60px', 'translate(312 781)'],
        ['less room', '20px', 'translate(312 790)'],
    ])('in a vertical book goes into the margin at the top of any page, with %s', (_, columnGap, expected) => {
        styles.set(document.body, { writingMode: 'vertical-rl' });
        styles.set(document.documentElement, { columnGap });
        place(table, new DOMRect(30, 800, 300, 50));

        expect(readPlace(table)).toBe(expected);
    });

    it.each([
        [312, 81, true], [330, 99, true],
        [311, 90, false], [331, 90, false], [320, 80, false], [320, 100, false],
    ])('a touch at (%d, %d) is on it: %s', (x, y, isOn) => {
        place(table, new DOMRect(30, 100, 300, 50));

        expect(dataSource.isAt(table, x, y)).toBe(isOn);
    });
});
