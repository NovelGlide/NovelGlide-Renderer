import { SearchCurrentResultDto } from '@src/features/search/data/data_transfer_objects/SearchCurrentResultDto';

/**
 * `SearchCurrentResultDto`: the `setCurrentSearchResult` payload Dart sends, a bare
 * value and not an object, read by `parse`. What is no string is malformed:
 * `parse` gives null and logs nothing (the channel does).
 */
describe('SearchCurrentResultDto.parse', () => {
    it.each([['epubcfi(/6/4!/4/2)'], ['']])('reads %p into an instance holding it', (payload) => {
        const message = SearchCurrentResultDto.parse(payload);

        expect(message).toBeInstanceOf(SearchCurrentResultDto);
        expect(message?.cfi).toBe(payload);
    });

    it.each([
        [undefined], [null], [42], [true], [['x']], [{ value: 'x' }],
    ])('rejects %p', (payload) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        expect(SearchCurrentResultDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
