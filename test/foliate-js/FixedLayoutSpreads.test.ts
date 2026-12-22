import { getSpreads } from '@foliate/spreads.js';

/**
 * How our foliate fork groups a book's fixed-layout pages into spreads
 * (`getSpreads` in `foliate-js/spreads.js`, which `FixedLayout` builds its spreads with): a reflowed file is in no
 * spread and ends the one before it, and a centered page, or one with no
 * spread, stands alone.
 *
 * Techniques: decision table (page mark x book direction), boundary values
 * (a reflowed file first, last and between pages), error guessing (two
 * centered pages in a row).
 */

/** A section of a test book: its layout and its marks. */
class TestSection {
    constructor(
        readonly name: string,
        readonly layout: string = 'pre-paginated',
        readonly pageSpread?: string,
        readonly spread?: string,
    ) {}
}

interface TestSpread {
    left?: TestSection;
    right?: TestSection;
    center?: TestSection;
}

/** Each spread as `left|right` or `=center`, by section name. */
function describeSpreads(spreads: TestSpread[]): string[] {
    return spreads.map((spread) => (spread.center
        ? `=${spread.center.name}`
        : `${spread.left?.name ?? '-'}|${spread.right?.name ?? '-'}`));
}

function readSpreads(sections: TestSection[], rtl = false, spread?: string): string[] {
    return describeSpreads(getSpreads(sections, { rtl, spread }) as TestSpread[]);
}

describe('the foliate fork\'s getSpreads', () => {
    it('pairs a fixed-layout book as foliate does, the first page alone on the right', () => {
        const sections = ['a', 'b', 'c', 'd'].map((name) => new TestSection(name));

        expect(readSpreads(sections)).toEqual(['-|a', 'b|c', 'd|-']);
        expect(readSpreads(sections, true)).toEqual(['a|-', 'c|b', '-|d']);
    });

    it('leaves reflowed files out and breaks the spread at each of them', () => {
        const sections = [
            new TestSection('text0', 'reflowable'),
            new TestSection('a'),
            new TestSection('b'),
            new TestSection('c'),
            new TestSection('text1', 'reflowable'),
            new TestSection('d'),
            new TestSection('text2', 'reflowable'),
        ];

        expect(readSpreads(sections)).toEqual(['a|b', 'c|-', 'd|-']);
    });

    it('shows a page with no spread alone and centered', () => {
        const sections = [
            new TestSection('text0', 'reflowable'),
            new TestSection('a', 'pre-paginated', undefined, 'none'),
            new TestSection('text1', 'reflowable'),
            new TestSection('b', 'pre-paginated', undefined, 'none'),
        ];

        expect(readSpreads(sections)).toEqual(['=a', '=b']);
    });

    it('gives each of two centered pages in a row a spread of its own', () => {
        const sections = [
            new TestSection('a', 'pre-paginated', 'center'),
            new TestSection('b', 'pre-paginated', 'center'),
            new TestSection('c'),
        ];

        expect(readSpreads(sections)).toEqual(['=a', '=b', 'c|-']);
    });

    it('centers every fixed-layout page of a book with no spread, and still leaves reflowed files out', () => {
        const sections = [
            new TestSection('a'),
            new TestSection('text', 'reflowable'),
            new TestSection('b'),
        ];

        expect(readSpreads(sections, false, 'none')).toEqual(['=a', '=b']);
    });

    it('puts a marked page on its side after a reflowed file', () => {
        const sections = [
            new TestSection('text', 'reflowable'),
            new TestSection('a', 'pre-paginated', 'right'),
            new TestSection('b', 'pre-paginated', 'left'),
        ];

        expect(readSpreads(sections)).toEqual(['-|a', 'b|-']);
    });
});
