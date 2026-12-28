import { TextStyleJustifiedDto } from '@src/features/text-style/data/data_transfer_objects/TextStyleJustifiedDto';

/**
 * `TextStyleJustifiedDto`: the `setJustified` payload Dart sends, a bare
 * value and not an object, read by `parse`. What is no boolean is malformed:
 * `parse` gives null and logs nothing (the channel does).
 */
describe('TextStyleJustifiedDto.parse', () => {
    it.each([[true], [false]])('reads %p into an instance holding it', (payload) => {
        const message = TextStyleJustifiedDto.parse(payload);

        expect(message).toBeInstanceOf(TextStyleJustifiedDto);
        expect(message?.isJustified).toBe(payload);
    });

    it.each([
        [undefined], [null], ['true'], [0], [1], [{ isJustified: true }],
    ])('rejects %p', (payload) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        expect(TextStyleJustifiedDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
