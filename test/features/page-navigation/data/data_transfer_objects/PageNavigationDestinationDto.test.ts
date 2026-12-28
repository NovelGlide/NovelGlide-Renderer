import { PageNavigationDestinationDto } from '@src/features/page-navigation/data/data_transfer_objects/PageNavigationDestinationDto';

/**
 * `PageNavigationDestinationDto`: the `goto` payload Dart sends, a bare
 * value and not an object, read by `parse`. What is no string is malformed:
 * `parse` gives null and logs nothing (the channel does).
 */
describe('PageNavigationDestinationDto.parse', () => {
    it.each([['epubcfi(/6/4!/4/2)'], ['ch1.xhtml#p1'], ['']])('reads %p into an instance holding it', (payload) => {
        const message = PageNavigationDestinationDto.parse(payload);

        expect(message).toBeInstanceOf(PageNavigationDestinationDto);
        expect(message?.destination).toBe(payload);
    });

    it.each([
        [undefined], [null], [42], [true], [['x']], [{ value: 'x' }],
    ])('rejects %p', (payload) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        expect(PageNavigationDestinationDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
