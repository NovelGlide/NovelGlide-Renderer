import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';
import { PageNumberColorEntity } from '@src/features/page-number/domain/entities/PageNumberColorEntity';

function choose(textColor: string, behindColor: string | null): SharedCssColorEntity {
    return new PageNumberColorEntity(
        new SharedCssColorEntity(textColor),
        behindColor === null ? null : new SharedCssColorEntity(behindColor),
    ).chooseColor();
}

/** A number is paler than the text, and has a contrast of at least 4.5 with the page. */
describe('PageNumberColorEntity.chooseColor', () => {
    it('mixes two fifths of the page into a clear text', () => {
        expect(choose('rgb(0, 0, 0)', 'rgb(255, 255, 255)').value).toBe('rgb(102, 102, 102)');
    });

    it('mixes a translucent text as it is seen on the page', () => {
        expect(choose('rgba(0, 0, 0, 0.9)', 'rgb(255, 255, 255)').value).toBe('rgb(117.3, 117.3, 117.3)');
    });

    it.each([
        ['rgb(80, 80, 80)', 'rgb(255, 255, 255)'],
        ['rgb(180, 180, 180)', 'rgb(18, 18, 18)'],
        ['rgb(110, 110, 110)', 'rgb(255, 255, 255)'],
    ])('mixes less into %s on %s, as much as can still be read', (text, page) => {
        const color = choose(text, page);
        const behind = new SharedCssColorEntity(page);
        const contrast = color.measureContrastWith(behind)!;

        expect(contrast).toBeGreaterThanOrEqual(4.5);
        expect(contrast).toBeLessThanOrEqual(new SharedCssColorEntity(text).measureContrastWith(behind)!);
        // A step paler could not be read.
        const paler = color.buildMixedWith(behind, 0.07);
        expect(paler.measureContrastWith(behind)!).toBeLessThan(4.5);
    });

    it('takes a contrast of 4.5 itself', () => {
        const measure = jest.spyOn(SharedCssColorEntity.prototype, 'measureContrastWith').mockReturnValue(4.5);
        const color = choose('rgb(0, 0, 0)', 'rgb(255, 255, 255)');
        measure.mockRestore();

        expect(color.value).toBe('rgb(102, 102, 102)');
    });

    it('takes the text\'s own colour when a step paler can\'t be read', () => {
        // 4.54 on white.
        expect(choose('rgb(118, 118, 118)', 'rgb(255, 255, 255)').value).toBe('rgb(118, 118, 118)');
    });

    it('goes darker than a text that can\'t be read itself, as little as it takes', () => {
        const contrast = choose('rgb(200, 200, 200)', 'rgb(255, 255, 255)')
            .measureContrastWith(new SharedCssColorEntity('rgb(255, 255, 255)'))!;

        expect(contrast).toBeGreaterThanOrEqual(4.5);
        expect(contrast).toBeLessThan(4.8);
    });

    it.each([
        ['the page isn\'t known', 'rgb(1, 2, 3)', null],
        ['the page can\'t be read', 'rgb(1, 2, 3)', 'color(srgb 1 1 1)'],
        ['the text can\'t be read', 'unset', 'rgb(255, 255, 255)'],
    ])('is the text\'s while %s', (_label, text, page) => {
        expect(choose(text, page).value).toBe(text);
    });
});
