import { LookupHighlightColorDto } from '@src/features/lookup/data/data_transfer_objects/LookupHighlightColorDto';

/**
 * `LookupHighlightColorDto`: the `setLookupHighlightColor` payload Dart sends, a bare
 * value and not an object, read by `parse`. What is no non-empty string is malformed:
 * `parse` gives null and logs nothing (the channel does).
 */
describe('LookupHighlightColorDto.parse', () => {
    it.each([['rgba(18.0, 18.0, 18.0, 1.0)']])('reads %p into an instance holding it', (payload) => {
        const message = LookupHighlightColorDto.parse(payload);

        expect(message).toBeInstanceOf(LookupHighlightColorDto);
        expect(message?.color).toBe(payload);
    });

    it.each([
        [undefined], [null], [''], [42], [true], [['#fff']], [{ color: '#fff' }],
    ])('rejects %p', (payload) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        expect(LookupHighlightColorDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
