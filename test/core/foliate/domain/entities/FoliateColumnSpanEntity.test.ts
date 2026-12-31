import { FoliateColumnSpanEntity } from '@src/core/foliate/domain/entities/FoliateColumnSpanEntity';

/**
 * Where a box stands in the columns of a section, 1000 px each with 100 px of
 * the gap on either side.
 *
 * Technique: boundary values (the length of a page, the edge of a column, and
 * the px either may be off by rounding).
 */
function buildSpan(start: number, end: number): FoliateColumnSpanEntity {
    return new FoliateColumnSpanEntity(start, end, 1000, 200);
}

describe('FoliateColumnSpanEntity', () => {
    it('has room for what fits between the gaps', () => {
        expect(buildSpan(100, 200).roomLength).toBe(800);
    });

    it.each([
        [900, false],
        [901, false],
        [902, true],
    ])('from 100 to %i is too long: %s', (end, isTooLong) => {
        expect(buildSpan(100, end).isTooLong).toBe(isTooLong);
    });

    it.each([
        [100, 900, false],
        [100, 1000, false],
        [100, 1001, true],
        [998, 1100, true],
        [999, 1100, false],
        [1100, 1900, false],
    ])('from %i to %i is cut: %s', (start, end, isCut) => {
        expect(buildSpan(start, end).isCut).toBe(isCut);
    });

    it('has the room left in the column it starts in', () => {
        expect(buildSpan(1300, 2500).roomFromStart).toBe(600);
    });

    it('has the room left in the column it ends in', () => {
        expect(buildSpan(700, 1400).roomFromEnd).toBe(300);
    });
});
