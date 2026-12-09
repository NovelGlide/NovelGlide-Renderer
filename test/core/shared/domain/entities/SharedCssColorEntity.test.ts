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
