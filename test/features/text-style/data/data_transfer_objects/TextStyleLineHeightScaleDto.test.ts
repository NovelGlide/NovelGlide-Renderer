import { TextStyleLineHeightScaleDto } from '@src/features/text-style/data/data_transfer_objects/TextStyleLineHeightScaleDto';

/**
 * `TextStyleLineHeightScaleDto`: the `setLineHeightScale` payload Dart sends, a bare
 * value and not an object, read by `parse`. What is no finite number is malformed:
 * `parse` gives null and logs nothing (the channel does).
 */
describe('TextStyleLineHeightScaleDto.parse', () => {
    it.each([[2], [1.5]])('reads %p into an instance holding it', (payload) => {
        const message = TextStyleLineHeightScaleDto.parse(payload);

        expect(message).toBeInstanceOf(TextStyleLineHeightScaleDto);
        expect(message?.lineHeightScale).toBe(payload);
    });

    it.each([
        [undefined], [null], ['1.5'], [Number.NaN], [Number.POSITIVE_INFINITY], [true], [{ lineHeightScale: 1.5 }],
    ])('rejects %p', (payload) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        expect(TextStyleLineHeightScaleDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
