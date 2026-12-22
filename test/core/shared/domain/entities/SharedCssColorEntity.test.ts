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
