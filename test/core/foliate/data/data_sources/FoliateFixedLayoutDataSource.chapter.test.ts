import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import type { FoliateBook, FoliateTocItem } from '@src/core/foliate/types/FoliateBook';
import { FakeBookSection } from '../../../../support/FakeBookSection';

/**
 * `FoliateFixedLayoutDataSource`: where the chapters of a fixed-layout
 * book start, from its table of contents.
 *
 * `splitTOCHref` is foliate's: it names the section an href points at, which
 * the stand-in reads as the text before a `#`.
 *
 * Techniques: equivalence partitioning (no table, a flat one, a nested one,
 * entries that point nowhere), boundary-value (two entries on one section,
 * entries out of order, the first and the last section).
 */
describe('FoliateFixedLayoutDataSource', () => {
    const finder = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource());

    function buildBook(
        toc: FoliateTocItem[] | null | undefined,
        hasSplitter = true,
    ): FoliateBook {
        return {
            toc,
            sections: ['p0.xhtml', 'p1.xhtml', 'p2.xhtml', 'p3.xhtml', 'p4.xhtml']
                .map((id) => new FakeBookSection(id)),
            splitTOCHref: hasSplitter
                ? (href: string) => href.split('#')
                : undefined,
        } as never;
    }

    function item(href: string, subitems?: FoliateTocItem[]): FoliateTocItem {
        return { label: href, href, subitems };
    }

    it('finds no chapter start in a book with no table of contents', async () => {
        expect(await finder.findChapterStartsAsync(buildBook(null))).toEqual([]);
        expect(await finder.findChapterStartsAsync(buildBook(undefined))).toEqual([]);
    });

    it('finds the section each entry points at', async () => {
        const book = buildBook([item('p0.xhtml'), item('p2.xhtml'), item('p4.xhtml#end')]);

        expect(await finder.findChapterStartsAsync(book)).toEqual([0, 2, 4]);
    });

    it('reads the entries below an entry as chapters too', async () => {
        const book = buildBook([item('p0.xhtml', [item('p1.xhtml', [item('p3.xhtml')])]), item('p2.xhtml')]);

        expect(await finder.findChapterStartsAsync(book)).toEqual([0, 1, 2, 3]);
    });

    it('lists two entries on one section once, and the starts in order', async () => {
        const book = buildBook([item('p3.xhtml#a'), item('p1.xhtml'), item('p3.xhtml#b')]);

        expect(await finder.findChapterStartsAsync(book)).toEqual([1, 3]);
    });

    it('skips an entry that points at no section the spine holds', async () => {
        const book = buildBook([item('p1.xhtml'), item('missing.xhtml'), item('p2.xhtml')]);

        expect(await finder.findChapterStartsAsync(book)).toEqual([1, 2]);
    });

    it('skips an entry that links nowhere', async () => {
        const nowhere = { label: 'x', href: null } as never as FoliateTocItem;
        const book = buildBook([nowhere, item('p2.xhtml')]);

        expect(await finder.findChapterStartsAsync(book)).toEqual([2]);
    });

    it('skips an entry foliate names no section for', async () => {
        const book = buildBook([item('p2.xhtml')]);
        book.splitTOCHref = () => [];

        expect(await finder.findChapterStartsAsync(book)).toEqual([]);
    });

    it('finds nothing in a book that cannot split an href', async () => {
        const book = buildBook([item('p2.xhtml')], false);

        expect(await finder.findChapterStartsAsync(book)).toEqual([]);
    });
});
