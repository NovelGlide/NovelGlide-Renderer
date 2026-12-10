import { TextMarkPageColorDto } from '@src/features/text-mark/data/data_transfer_objects/TextMarkPageColorDto';

/**
 * `TextMarkPageColorDto` (`src/features/text-mark/data/data_transfer_objects/TextMarkPageColorDto.ts`): the
 * `setPageColor` message Dart sends, read off the bridge by `parse`. Its
 * payload is the bare CSS colour string (an rgba() string, as the host writes it),
 * not an object. A payload that is no non-empty string is malformed: `parse`
 * gives null and logs nothing (the service logs).
 */

describe('TextMarkPageColorDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads a colour string into an instance holding it', () => {
        const message = TextMarkPageColorDto.parse('rgba(18.0, 18.0, 18.0, 1.0)');

        expect(message).toBeInstanceOf(TextMarkPageColorDto);
        expect(message?.color).toBe('rgba(18.0, 18.0, 18.0, 1.0)');
    });

    it.each<[string, unknown]>([
        ['undefined, a missing value', undefined],
        ['null', null],
        ['a number', 42],
        ['a boolean', true],
        ['an array', ['rgba(18.0, 18.0, 18.0, 1.0)']],
        ['an object holding the colour', { color: 'rgba(18.0, 18.0, 18.0, 1.0)' }],
        ['an empty string', ''],
    ])('rejects %s', (_, payload) => {
        expect(TextMarkPageColorDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });
});
