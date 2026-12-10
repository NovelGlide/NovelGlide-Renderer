import { FoliateFixedLayoutShapeEnum } from '@src/core/foliate/domain/entities/FoliateFixedLayoutShapeEnum';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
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
    const shaper = new FoliateFixedLayoutDataSource();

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

    describe('applyShape', () => {
        function buildBook(rendition: object | undefined): FoliateBook {
            return { rendition, sections: [] } as never;
        }

        it.each([
            [FoliateFixedLayoutShapeEnum.Single, 'none'],
            [FoliateFixedLayoutShapeEnum.Paired, 'both'],
        ])('gives a fixed-layout book the spread value foliate reads for %s', (shape, spread) => {
            const book = buildBook({ layout: 'pre-paginated', spread: 'landscape', viewport: 'width=1,height=2' });

            shaper.applyShape(book, shape);

            expect(book.rendition).toEqual({ layout: 'pre-paginated', spread, viewport: 'width=1,height=2' });
        });

        it('leaves a reflowed book as it is', () => {
            const book = buildBook({ layout: 'reflowable' });

            shaper.applyShape(book, FoliateFixedLayoutShapeEnum.Paired);

            expect(book.rendition).toEqual({ layout: 'reflowable' });
        });

        it('leaves a book with no rendition as it is', () => {
            const book = buildBook(undefined);

            shaper.applyShape(book, FoliateFixedLayoutShapeEnum.Paired);

            expect(book.rendition).toBeUndefined();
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

    describe('isFixedLayoutBook', () => {
        it('tells a pre-paginated book from one that is not', () => {
            expect(shaper.isFixedLayoutBook({ rendition: { layout: 'pre-paginated' } } as never)).toBe(true);
            expect(shaper.isFixedLayoutBook({ rendition: { layout: 'reflowable' } } as never)).toBe(false);
            expect(shaper.isFixedLayoutBook({} as never)).toBe(false);
        });
    });
});
