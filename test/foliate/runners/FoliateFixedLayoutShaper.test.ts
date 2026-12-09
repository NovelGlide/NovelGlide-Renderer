import { FoliateFixedLayoutShapeEnum } from '@src/foliate/entities/FoliateFixedLayoutShapeEnum';
import { FoliateFixedLayoutShaper } from '@src/foliate/runners/FoliateFixedLayoutShaper';
import type { FoliateBook } from '@src/foliate/types/FoliateBook';

/**
 * `FoliateFixedLayoutShaper`: whether a fixed-layout book shows its pages one
 * at a time or in pairs, and what it hands foliate for it.
 *
 * Techniques: decision table (the reader's request over the container's
 * room), boundary-value (a container exactly one column wide, one pixel
 * wider, the default limit used while Flutter has set none).
 */
describe('FoliateFixedLayoutShaper', () => {
    const shaper = new FoliateFixedLayoutShaper();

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

    describe('decide', () => {
        it.each([
            [2, 1000, 720, FoliateFixedLayoutShapeEnum.Paired],
            [2, 600, 720, FoliateFixedLayoutShapeEnum.Single],
            [1, 1000, 720, FoliateFixedLayoutShapeEnum.Single],
            [1, 600, 720, FoliateFixedLayoutShapeEnum.Single],
        ])('asked for %i columns in %ipx with a %ipx limit: %s', (columns, width, limit, shape) => {
            expect(shaper.decide(columns, width, limit)).toBe(shape);
        });

        it('shows a page at a time before Flutter has set a column count', () => {
            expect(shaper.decide(null, 1000, 720)).toBe(FoliateFixedLayoutShapeEnum.Single);
        });

        it('uses the default limit before Flutter has set one', () => {
            expect(shaper.decide(2, 1000, null)).toBe(FoliateFixedLayoutShapeEnum.Paired);
            expect(shaper.decide(2, 700, null)).toBe(FoliateFixedLayoutShapeEnum.Single);
        });
    });

    describe('apply', () => {
        function buildBook(rendition: object | undefined): FoliateBook {
            return { rendition, sections: [] } as never;
        }

        it.each([
            [FoliateFixedLayoutShapeEnum.Single, 'none'],
            [FoliateFixedLayoutShapeEnum.Paired, 'both'],
        ])('gives a fixed-layout book the spread value foliate reads for %s', (shape, spread) => {
            const book = buildBook({ layout: 'pre-paginated', spread: 'landscape', viewport: 'width=1,height=2' });

            shaper.apply(book, shape);

            expect(book.rendition).toEqual({ layout: 'pre-paginated', spread, viewport: 'width=1,height=2' });
        });

        it('leaves a reflowed book as it is', () => {
            const book = buildBook({ layout: 'reflowable' });

            shaper.apply(book, FoliateFixedLayoutShapeEnum.Paired);

            expect(book.rendition).toEqual({ layout: 'reflowable' });
        });

        it('leaves a book with no rendition as it is', () => {
            const book = buildBook(undefined);

            shaper.apply(book, FoliateFixedLayoutShapeEnum.Paired);

            expect(book.rendition).toBeUndefined();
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
