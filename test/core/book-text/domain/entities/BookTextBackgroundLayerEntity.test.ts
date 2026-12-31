import { BookTextBackgroundLayerEntity } from '@src/core/book-text/domain/entities/BookTextBackgroundLayerEntity';
import { BookTextPictureEntity } from '@src/core/book-text/domain/entities/BookTextPictureEntity';
import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';

function buildLayer(repeat: string, size: string): BookTextBackgroundLayerEntity {
    return new BookTextBackgroundLayerEntity('url("a")', repeat, size);
}

function buildPicture(width: number, height: number): BookTextPictureEntity {
    return new BookTextPictureEntity(new SharedCssColorEntity('rgb(0, 0, 0)'), width, height);
}

describe('BookTextBackgroundLayerEntity.isOverWholeBox', () => {
    it.each([
        ['no-repeat', 'cover', true],
        ['no-repeat', 'contain', true],
        ['repeat', 'auto', true],
        ['space round', 'auto', true],
        ['no-repeat', 'auto', false],
        ['repeat-x', 'auto', false],
        ['repeat-y', 'auto', false],
        ['no-repeat round', 'auto', false],
        ['round no-repeat', 'auto', false],
    ])('repeated `%s`, sized `%s`: %s', (repeat, size, expected) => {
        expect(buildLayer(repeat, size).isOverWholeBox).toBe(expected);
    });
});

describe('BookTextBackgroundLayerEntity.isBehindText', () => {
    it('a stripe repeated across fills the box down when only its width is set', () => {
        expect(buildLayer('repeat-x', '10px').isBehindText(400, 800, null)).toBe(true);
    });

    // The box is 400 by 800.
    it.each<[string, string, string, [number, number], boolean]>([
        ['repeated across, and as high as half the box', 'repeat-x', 'auto', [10, 400], true],
        ['repeated across, and lower', 'repeat-x', 'auto', [400, 399], false],
        ['repeated down, and as wide as half the box', 'repeat-y', 'auto', [200, 10], true],
        ['repeated down, and narrower', 'repeat-y', 'auto', [199, 800], false],
        ['repeated across alone, the other way of writing it', 'round no-repeat', 'auto', [10, 399], false],
        ['repeated down alone, the other way of writing it', 'no-repeat round', 'auto', [199, 10], false],
        ['once, small', 'no-repeat', 'auto', [100, 100], false],
        ['once, half the box each way', 'no-repeat', 'auto', [200, 400], true],
        ['once, small, set to half the box', 'no-repeat', '50% 50%', [10, 10], true],
        ['once, large, set to less than half the box wide', 'no-repeat', '49% 50%', [900, 900], false],
        ['once, small, set to a large size', 'no-repeat', '200px 400px', [10, 10], true],
        ['once, large, set to a low one', 'no-repeat', '200px 399px', [900, 900], false],
        ['only its width set: as high as its proportions make it', 'no-repeat', '200px', [10, 20], true],
        ['only its width set, and too low for its proportions', 'no-repeat', '200px', [20, 20], false],
        ['only its height set: as wide as its proportions make it', 'no-repeat', 'auto 400px', [10, 20], true],
        ['only its height set, and too narrow', 'no-repeat', 'auto 400px', [10, 21], false],
    ])('%s: `%s`, `%s`', (_name, repeat, size, [width, height], expected) => {
        expect(buildLayer(repeat, size).isBehindText(400, 800, buildPicture(width, height))).toBe(expected);
    });

    it.each([
        ['auto', true],
        ['100% 2px', false],
        ['50% auto', true],
        ['49% auto', false],
        ['auto 50%', true],
        ['auto 49%', false],
    ])('a gradient, which has no size of its own and fills the side left out, sized `%s`: %s', (size, expected) => {
        expect(buildLayer('no-repeat', size).isBehindText(400, 800, null)).toBe(expected);
    });
});
