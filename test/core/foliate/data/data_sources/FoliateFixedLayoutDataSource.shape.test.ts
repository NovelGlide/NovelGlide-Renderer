import { FoliateFixedLayoutShapeEnum } from '@src/core/foliate/domain/entities/FoliateFixedLayoutShapeEnum';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import type { FoliateBook } from '@src/core/foliate/types/FoliateBook';

/**
 * `FoliateFixedLayoutDataSource`: whether a fixed-layout book shows its pages one
 * at a time or in pairs, and what it hands foliate for it.
 *
 * Techniques: decision table (the reader's request over the container's
 * room), boundary-value (a container exactly one column wide, one pixel
 * wider, the default limit used while Flutter has set none).
 */
describe('FoliateFixedLayoutDataSource', () => {
    const shaper = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource());

    describe('hasRoomForSpread', () => {
        it.each([
            [720, 720, false],
            [721, 720, true],
            [1440, 720, true],
            [400, 720, false],
            [900, 800, true],
            [800, 800, false],
        ])('reads a container %ipx wide with a %ipx column limit as room: %s', (width, limit, hasRoom) => {
            expect(shaper.hasRoomForSpread(width, limit)).toBe(hasRoom);
        });

        it('takes the paginator\'s 720px limit while Flutter has set none', () => {
            expect(shaper.hasRoomForSpread(721, null)).toBe(true);
            expect(shaper.hasRoomForSpread(720, null)).toBe(false);
        });
    });

    describe('decideShape', () => {
        it.each([
            [2, 1000, 720, FoliateFixedLayoutShapeEnum.Paired],
            [2, 600, 720, FoliateFixedLayoutShapeEnum.Single],
            [1, 1000, 720, FoliateFixedLayoutShapeEnum.Single],
            [1, 600, 720, FoliateFixedLayoutShapeEnum.Single],
        ])('asked for %i columns in %ipx with a %ipx limit: %s', (columns, width, limit, shape) => {
            expect(shaper.decideShape(columns, width, limit)).toBe(shape);
        });

        it('shows a page at a time before Flutter has set a column count', () => {
            expect(shaper.decideShape(null, 1000, 720)).toBe(FoliateFixedLayoutShapeEnum.Single);
        });

        it('uses the default limit before Flutter has set one', () => {
            expect(shaper.decideShape(2, 1000, null)).toBe(FoliateFixedLayoutShapeEnum.Paired);
            expect(shaper.decideShape(2, 700, null)).toBe(FoliateFixedLayoutShapeEnum.Single);
        });
    });

    describe('prepareBook', () => {
        /** A book of [layouts], one per section, whose own rendition says [layout]. */
        function buildBook(layouts: string[], layout = 'pre-paginated'): FoliateBook {
            const sections = layouts.map((sectionLayout) => ({ layout: sectionLayout }));
            return { rendition: { layout, spread: 'landscape', viewport: 'width=1,height=2' }, sections, dir: 'ltr' } as never;
        }

        it.each([
            [FoliateFixedLayoutShapeEnum.Single, 'none'],
            [FoliateFixedLayoutShapeEnum.Paired, 'both'],
        ])('gives a book opened at a fixed-layout file the spread value foliate reads for %s', (shape, spread) => {
            const book = buildBook(['pre-paginated']);

            shaper.prepareBook(book, 0, shape, null);

            expect(book.rendition).toEqual({ layout: 'pre-paginated', spread, viewport: 'width=1,height=2' });
        });

        it('lays a book opened at a reflowed file out as text, its spread value untouched', () => {
            const book = buildBook(['pre-paginated', 'reflowable']);

            shaper.prepareBook(book, 1, FoliateFixedLayoutShapeEnum.Paired, null);

            expect(book.rendition).toEqual({ layout: 'reflowable', spread: 'landscape', viewport: 'width=1,height=2' });
        });

        it('lays a book opened at a fixed-layout file of a reflowed book out as pages', () => {
            const book = buildBook(['reflowable', 'pre-paginated'], 'reflowable');

            shaper.prepareBook(book, 1, FoliateFixedLayoutShapeEnum.Single, null);

            expect(book.rendition).toMatchObject({ layout: 'pre-paginated', spread: 'none' });
        });

        it.each([
            [true, 'rtl', 'left'],
            [false, 'ltr', 'right'],
        ])('reads the book right to left: %s, and turns a first page the display options placed', (isRightToLeft, dir, side) => {
            const book = buildBook(['pre-paginated', 'pre-paginated']);
            Object.assign(book.sections[0], { pageSpread: 'right', pageSpreadFromDisplayOptions: true });
            Object.assign(book.sections[1], { pageSpread: 'right' });

            shaper.prepareBook(book, 0, FoliateFixedLayoutShapeEnum.Paired, isRightToLeft);

            expect([book.dir, book.sections[0].pageSpread, book.sections[1].pageSpread]).toEqual([dir, side, 'right']);
        });

        it('keeps the book\'s own direction when none was decided', () => {
            const book = buildBook(['pre-paginated']);

            shaper.prepareBook(book, 0, FoliateFixedLayoutShapeEnum.Paired, null);

            expect(book.dir).toBe('ltr');
        });
    });

    describe('showAlone', () => {
        /** A book with a private field and a method that reads it, as foliate's `EPUB` keeps its state. */
        class PrivateStateBook {
            readonly sections: unknown[] = [];

            readonly dir = 'ltr';

            rendition: object | undefined = { layout: 'pre-paginated', spread: 'both', viewport: 'width=1,height=2' };

            #secret = 'private state';

            get secret(): string {
                return this.#secret;
            }

            resolveHref(href: string): string {
                return `${this.#secret}:${href}`;
            }
        }

        function showAloneBook(book: PrivateStateBook): FoliateBook {
            return shaper.showAlone(book as never);
        }

        it('gives a fixed-layout book a spread of one page, with the rest of its rendition', () => {
            const book = showAloneBook(new PrivateStateBook());

            expect(book.rendition).toEqual({ layout: 'pre-paginated', spread: 'none', viewport: 'width=1,height=2' });
        });

        it('does not change the book itself, which its own view keeps its spreads from', () => {
            const original = new PrivateStateBook();

            showAloneBook(original).rendition;

            expect(original.rendition).toEqual({ layout: 'pre-paginated', spread: 'both', viewport: 'width=1,height=2' });
        });

        it('reads every other property from the book: plain values, getters and methods that use its private state', () => {
            const book = showAloneBook(new PrivateStateBook());

            expect(book.dir).toBe('ltr');
            expect(book.sections).toEqual([]);
            expect((book as never as PrivateStateBook).secret).toBe('private state');
            expect(book.resolveHref('a.xhtml')).toBe('private state:a.xhtml');
        });

        it('leaves a reflowed book as it is, the very same object', () => {
            const reflowed = { rendition: { layout: 'reflowable' }, sections: [] } as never as FoliateBook;

            expect(shaper.showAlone(reflowed)).toBe(reflowed);
        });
    });

    describe('which files are laid out as pages', () => {
        /** A book whose own rendition says [layout], with a section for each of [layouts]. */
        function buildBook(layouts: (string | undefined)[], layout = 'pre-paginated'): FoliateBook {
            return { rendition: { layout }, sections: layouts.map((sectionLayout) => ({ layout: sectionLayout })) } as never;
        }

        it('reads each section by its own layout, else by the book\'s', () => {
            const book = buildBook(['reflowable', undefined, 'pre-paginated'], 'reflowable');

            expect([0, 1, 2, 3].map((index) => shaper.isFixedLayoutSection(book, index))).toEqual([false, false, true, false]);
        });

        it.each([
            [['pre-paginated', 'pre-paginated'], true, false],
            [['reflowable', 'pre-paginated'], true, true],
            [['reflowable', 'reflowable'], false, false],
        ])('reads sections laid out %j as any fixed-layout: %s, mixed: %s', (layouts, hasFixed, isMixed) => {
            const book = buildBook(layouts);

            expect([shaper.hasFixedLayoutSection(book), shaper.isMixedLayoutBook(book)]).toEqual([hasFixed, isMixed]);
        });
    });
});
