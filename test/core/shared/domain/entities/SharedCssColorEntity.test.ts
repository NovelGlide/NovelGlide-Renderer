import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';

describe('SharedCssColorEntity.isFullyTransparent', () => {
    it.each([
        'rgba(0, 0, 0, 0)',
        'rgba(12, 200, 7, 0)',
        'rgba(12,200,7,0)',
    ])('%s is fully transparent', (color) => {
        expect(new SharedCssColorEntity(color).isFullyTransparent).toBe(true);
    });

    it.each([
        ['an opaque colour', 'rgb(0, 0, 0)'],
        ['a colour with some alpha', 'rgba(0, 0, 0, 0.5)'],
        ['text before the colour', 'x rgba(0, 0, 0, 0)'],
        ['text after the colour', 'rgba(0, 0, 0, 0) x'],
        ['the name of a colour', 'transparent'],
    ])('%s is not fully transparent', (_label, color) => {
        expect(new SharedCssColorEntity(color).isFullyTransparent).toBe(false);
    });

    it('keeps the value it was given', () => {
        expect(new SharedCssColorEntity('rgb(1, 2, 3)').value).toBe('rgb(1, 2, 3)');
    });
});

describe('SharedCssColorEntity.isOpaque', () => {
    it.each([
        ['rgb(1, 2, 3)', true],
        ['rgba(1, 2, 3, 1)', true],
        ['rgba(255.0, 255.0, 255.0, 1.0)', true],
        ['rgba(1,2,3,1)', true],
        ['rgb(1, 2, 3 )', true],
        ['rgba(1, 2, 3, 0.99)', false],
        ['rgba(1, 2, 3, 0)', false],
        ['color(srgb 1 1 1)', false],
        ['x rgb(1, 2, 3)', false],
        ['rgb(1, 2, 3) x', false],
    ])('%s: %s', (color, isOpaque) => {
        expect(new SharedCssColorEntity(color).isOpaque).toBe(isOpaque);
    });
});

describe('SharedCssColorEntity.measureInvertedContrastWith', () => {
    it.each([
        ['rgb(0, 0, 0)', 'rgb(255, 255, 255)', 21],
        ['rgb(255, 255, 255)', 'rgb(0, 0, 0)', 21],
        ['rgb(9, 90, 200)', 'rgb(9, 90, 200)', 1],
        // The negatives, white on #CC9966, #00FFFF on black and #F5F5F5 on black, by the WCAG formula.
        ['rgb(0, 0, 0)', 'rgb(51, 102, 153)', 2.49],
        ['rgb(255, 0, 0)', 'rgb(255, 255, 255)', 16.75],
        ['rgb(10, 10, 10)', 'rgba(255.0, 255.0, 255.0, 1.0)', 19.26],
    ])('%s with %s: %s', (color, other, expected) => {
        expect(new SharedCssColorEntity(color).measureInvertedContrastWith(new SharedCssColorEntity(other)))
            .toBeCloseTo(expected, 1);
    });

    // 10 of 255 is still on the straight start of the sRGB curve.
    it('of a negative of 10, by the straight start of the curve', () => {
        expect(new SharedCssColorEntity('rgb(245, 245, 245)').measureInvertedContrastWith(new SharedCssColorEntity('rgb(255, 255, 255)')))
            .toBeCloseTo((10 / 255 / 12.92 + 0.05) / 0.05, 7);
    });

    it('is null when either colour is written another way', () => {
        const black = new SharedCssColorEntity('rgb(0, 0, 0)');
        const unknown = new SharedCssColorEntity('color(srgb 1 1 1)');

        expect(black.measureInvertedContrastWith(unknown)).toBeNull();
        expect(unknown.measureInvertedContrastWith(black)).toBeNull();
    });
});

describe('SharedCssColorEntity.buildNegative', () => {
    it.each([
        ['rgb(0, 100, 255)', 'rgb(255, 155, 0)'],
        ['rgba(255.0, 18.0, 0.0, 1.0)', 'rgb(0, 237, 255)'],
        ['rgba(0, 0, 0, 0.5)', 'rgb(255, 255, 255)'],
    ])('of %s is %s', (color, negative) => {
        expect(new SharedCssColorEntity(color).buildNegative()?.value).toBe(negative);
    });

    it('is null for another notation', () => {
        expect(new SharedCssColorEntity('color(srgb 1 1 1)').buildNegative()).toBeNull();
    });
});

describe('SharedCssColorEntity.rgb and alpha', () => {
    it.each<[string, number[] | null, number]>([
        ['rgb(1, 2, 3)', [1, 2, 3], 1],
        ['rgba(1.5, 2, 3, 0.25)', [1.5, 2, 3], 0.25],
        ['#ff8000', [255, 128, 0], 1],
        ['#FF8000', [255, 128, 0], 1],
        ['#ff80001', null, 0],
        ['x#ff8000', null, 0],
        ['#gg8000', null, 0],
        ['#ffgg00', null, 0],
        ['#ff80gg', null, 0],
        ['color(srgb 1 1 1)', null, 0],
    ])('%s: %p and %p', (value, rgb, alpha) => {
        const color = new SharedCssColorEntity(value);

        expect([color.rgb, color.alpha]).toEqual([rgb, alpha]);
    });
});

describe('SharedCssColorEntity.isGrey', () => {
    it.each([
        ['rgb(0, 0, 0)', true],
        ['rgb(100, 115, 105)', true],
        ['rgb(100, 116, 105)', false],
        ['rgb(0, 0, 200)', false],
        // Of no channels, it has no hue either.
        ['color(srgb 1 1 1)', true],
    ])('%s: %s', (value, isGrey) => {
        expect(new SharedCssColorEntity(value).isGrey).toBe(isGrey);
    });
});

describe('SharedCssColorEntity.measureContrastWith', () => {
    it('reads a channel at the edge of the linear part as the end of it', () => {
        const edge = 0.04045 * 255;

        expect(new SharedCssColorEntity(`rgb(${edge}, ${edge}, ${edge})`).measureContrastWith(new SharedCssColorEntity('rgb(0, 0, 0)')))
            .toBeCloseTo((0.04045 / 12.92 + 0.05) / 0.05, 9);
    });

    it.each([
        ['rgb(0, 0, 0)', 'rgb(255, 255, 255)', 21],
        ['rgb(119, 119, 119)', 'rgb(255, 255, 255)', 4.48],
        ['rgb(255, 0, 0)', 'rgb(255, 255, 255)', 4],
    ])('%s with %s: %s, either way round', (value, otherValue, expected) => {
        const [color, other] = [value, otherValue].map((v) => new SharedCssColorEntity(v));

        expect(color.measureContrastWith(other)).toBeCloseTo(expected, 2);
        expect(other.measureContrastWith(color)).toBeCloseTo(expected, 2);
    });

    it('is null when either can\'t be read', () => {
        const [color, unknown] = ['rgb(0, 0, 0)', 'color(srgb 1 1 1)'].map((v) => new SharedCssColorEntity(v));

        expect([color.measureContrastWith(unknown), unknown.measureContrastWith(color)]).toEqual([null, null]);
    });
});

describe('SharedCssColorEntity.measureDifferenceFrom', () => {
    // The distances of the Oklab values published for sRGB: white (1, 0, 0), black (0, 0, 0),
    // red (0.6280, 0.2249, 0.1258), green (0.8664, -0.2339, 0.1795), blue (0.4520, -0.0325, -0.3115).
    it.each([
        ['rgb(0, 0, 0)', 'rgb(255, 255, 255)', 1],
        ['rgb(255, 0, 0)', 'rgb(0, 0, 0)', 0.6788],
        ['rgb(0, 255, 0)', 'rgb(0, 0, 0)', 0.9152],
        ['rgb(0, 0, 255)', 'rgb(0, 0, 0)', 0.5499],
        ['rgb(255, 0, 0)', 'rgb(0, 255, 0)', 0.5198],
        ['rgb(255, 0, 0)', 'rgb(0, 0, 255)', 0.5371],
        ['rgb(10, 20, 30)', 'rgb(10, 20, 30)', 0],
    ])('%s from %s: %s', (value, other, expected) => {
        expect(new SharedCssColorEntity(value).measureDifferenceFrom(new SharedCssColorEntity(other)))
            .toBeCloseTo(expected, 3);
    });

    it('is 0 when either can\'t be read', () => {
        const [color, unknown] = ['rgb(0, 0, 0)', 'color(srgb 1 1 1)'].map((v) => new SharedCssColorEntity(v));

        expect([color.measureDifferenceFrom(unknown), unknown.measureDifferenceFrom(color)]).toEqual([0, 0]);
    });
});

describe('SharedCssColorEntity.buildOver', () => {
    it.each([
        ['rgb(1, 2, 3)', 'rgb(200, 200, 200)', 'rgb(1, 2, 3)'],
        ['rgba(0, 0, 0, 0.5)', 'rgb(200, 100, 50)', 'rgb(100, 50, 25)'],
        ['rgba(0, 0, 0, 0)', 'rgb(200, 100, 50)', 'rgb(200, 100, 50)'],
        // Two half transparent layers let a quarter of what is under them through.
        ['rgba(255, 0, 0, 0.5)', 'rgba(0, 0, 255, 0.5)', 'rgba(170, 0, 85, 0.75)'],
        ['rgba(9, 9, 9, 0)', 'rgba(5, 5, 5, 0)', 'rgba(5, 5, 5, 0)'],
        ['color(srgb 1 1 1)', 'rgb(1, 2, 3)', 'rgb(1, 2, 3)'],
        ['rgba(1, 2, 3, 0.5)', 'color(srgb 1 1 1)', 'rgba(1, 2, 3, 0.5)'],
    ])('%s over %s: %s', (value, under, expected) => {
        expect(new SharedCssColorEntity(value).buildOver(new SharedCssColorEntity(under)).value).toBe(expected);
    });
});

describe('SharedCssColorEntity.buildMixedWith', () => {
    it.each([
        ['rgb(200, 100, 0)', 'rgb(0, 0, 0)', 0.25, 'rgb(150, 75, 0)'],
        ['rgba(200, 100, 0, 0.5)', 'rgb(255, 255, 255)', 1, 'rgb(255, 255, 255)'],
        ['color(srgb 1 1 1)', 'rgb(0, 0, 0)', 0.5, 'color(srgb 1 1 1)'],
        ['rgb(200, 100, 0)', 'color(srgb 1 1 1)', 0.5, 'rgb(200, 100, 0)'],
    ])('%s with %s at %s: %s', (value, other, share, expected) => {
        expect(new SharedCssColorEntity(value).buildMixedWith(new SharedCssColorEntity(other), share).value)
            .toBe(expected);
    });
});

describe('SharedCssColorEntity.findClearTowards', () => {
    const color = new SharedCssColorEntity('rgb(200, 100, 0)');
    const black = new SharedCssColorEntity('rgb(0, 0, 0)');

    it('is the first shade that is clear, a fiftieth of the way at a time', () => {
        expect(color.findClearTowards(black, () => true).value).toBe('rgb(196, 98, 0)');
        expect(color.findClearTowards(black, ({ rgb }) => rgb![0] <= 100).value).toBe('rgb(100, 50, 0)');
    });

    it('is the end itself when no shade is, asked of none past it', () => {
        const isClear = jest.fn((_color: SharedCssColorEntity) => false);

        expect(color.findClearTowards(black, isClear)).toBe(black);
        expect(isClear).toHaveBeenCalledTimes(49);
        expect(isClear.mock.lastCall![0].value).toBe('rgb(4, 2, 0)');
    });
});

describe('SharedCssColorEntity.findDarkerOf and findClearestEnd', () => {
    it('findDarkerOf is the one of less luminance, itself when they are the same', () => {
        const [black, blue, yellow, sameBlue, unknown] = ['rgb(0, 0, 0)', 'rgb(0, 0, 255)', 'rgb(200, 200, 0)', 'rgb(0, 0, 255)', 'oklab(1 0 0)']
            .map((value) => new SharedCssColorEntity(value));

        expect(blue.findDarkerOf(yellow)).toBe(blue);
        expect(yellow.findDarkerOf(blue)).toBe(blue);
        expect(blue.findDarkerOf(sameBlue)).toBe(blue);
        // One that can't be read counts as black.
        expect(unknown.findDarkerOf(blue)).toBe(unknown);
        expect(blue.findDarkerOf(unknown)).toBe(unknown);
        expect(black.findDarkerOf(unknown)).toBe(black);
    });

    it.each([
        ['rgb(255, 255, 255)', 'rgb(0, 0, 0)'],
        ['rgb(120, 120, 120)', 'rgb(0, 0, 0)'],
        ['rgb(110, 110, 110)', 'rgb(255, 255, 255)'],
        ['rgb(0, 0, 0)', 'rgb(255, 255, 255)'],
        ['color(srgb 1 1 1)', 'rgb(255, 255, 255)'],
    ])('%s stands out most from %s', (value, end) => {
        expect(new SharedCssColorEntity(value).findClearestEnd().value).toBe(end);
    });
});
