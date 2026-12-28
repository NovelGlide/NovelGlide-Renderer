import { SearchQueryDto } from '@src/features/search/data/data_transfer_objects/SearchQueryDto';

/**
 * `SearchQueryDto`: the `searchInWholeBook` payload Dart sends, a bare
 * value and not an object, read by `parse`. What is no string is malformed:
 * `parse` gives null and logs nothing (the channel does).
 */
describe('SearchQueryDto.parse', () => {
    it.each([['月'], ['']])('reads %p into an instance holding it', (payload) => {
        const message = SearchQueryDto.parse(payload);

        expect(message).toBeInstanceOf(SearchQueryDto);
        expect(message?.query).toBe(payload);
    });

    it.each([
        [undefined], [null], [42], [true], [['x']], [{ value: 'x' }],
    ])('rejects %p', (payload) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        expect(SearchQueryDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
