import { PageNumberPlaceEntity } from '@src/features/page-number/domain/entities/PageNumberPlaceEntity';

/**
 * Which number each side of the page in view has. Decision table over the page,
 * the pages of the section, the sides and the blank ones.
 */
describe('PageNumberPlaceEntity.buildNumbers', () => {
    it.each<[string, [number, number, number, boolean, boolean], (number | null)[]]>([
        ['the first page', [1, 3, 1, false, false], [1]],
        ['the last page', [3, 3, 1, false, false], [3]],
        ['the only page of a section', [1, 1, 1, false, false], [null]],
        ['the first spread', [1, 3, 2, false, false], [1, 2]],
        ['a later spread', [3, 3, 2, false, false], [5, 6]],
        ['a spread whose last side is blank', [2, 2, 2, false, true], [3, null]],
        ['an only spread', [1, 1, 2, false, false], [1, 2]],
        ['an only spread with one side', [1, 1, 2, false, true], [null, null]],
        ['a blank first side, which is not counted', [1, 2, 2, true, false], [null, 1]],
        ['the spread after a blank first side', [2, 2, 2, true, false], [2, 3]],
        ['the last spread after a blank first side, half blank', [2, 2, 2, true, true], [2, null]],
        ['an only spread with its first side blank', [1, 1, 2, true, false], [null, null]],
        ['the virtual page before the section', [0, 3, 1, false, false], [null]],
        ['the virtual page after the section', [4, 3, 1, false, false], [null]],
    ])('%s', (_label, place, expected) => {
        expect(new PageNumberPlaceEntity(...place).buildNumbers()).toEqual(expected);
    });
});
