import { TextStyleFontSizeDto } from '@src/features/text-style/data/data_transfer_objects/TextStyleFontSizeDto';

/**
 * `TextStyleFontSizeDto`: the `setFontSize` payload Dart sends, a bare
 * value and not an object, read by `parse`. What is no finite number is malformed:
 * `parse` gives null and logs nothing (the channel does).
 */
describe('TextStyleFontSizeDto.parse', () => {
    it.each([[16], [18.5]])('reads %p into an instance holding it', (payload) => {
        const message = TextStyleFontSizeDto.parse(payload);

        expect(message).toBeInstanceOf(TextStyleFontSizeDto);
        expect(message?.fontSize).toBe(payload);
    });

    it.each([
        [undefined], [null], ['16'], [Number.NaN], [Number.POSITIVE_INFINITY], [true], [{ size: 16 }],
    ])('rejects %p', (payload) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        expect(TextStyleFontSizeDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
