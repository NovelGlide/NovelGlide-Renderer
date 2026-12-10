import { ColumnLayoutMaxInlineSizeDto } from '@src/features/column-layout/data/data_transfer_objects/ColumnLayoutMaxInlineSizeDto';

/** `ColumnLayoutMaxInlineSizeDto` (`src/features/column-layout/data/data_transfer_objects/ColumnLayoutMaxInlineSizeDto.ts`): the message Dart sends, read off the bridge by `parse`. Whether the number is sensible is the Service's to judge. */
describe('ColumnLayoutMaxInlineSizeDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads a well-formed payload into the Dto', () => {
        const dto = ColumnLayoutMaxInlineSizeDto.parse({ pixels: 640 });

        expect(dto).toBeInstanceOf(ColumnLayoutMaxInlineSizeDto);
        expect(dto).toMatchObject({ pixels: 640 });
    });

    it.each([['0', 0], ['a negative number', -720], ['NaN', Number.NaN], ['Infinity', Number.POSITIVE_INFINITY]])('reads %s as a Dto and logs nothing', (_label, pixels) => {
        const dto = ColumnLayoutMaxInlineSizeDto.parse({ pixels });

        expect(dto).toBeInstanceOf(ColumnLayoutMaxInlineSizeDto);
        expect(Object.is(dto?.pixels, pixels)).toBe(true);
        expect(warn).not.toHaveBeenCalled();
    });

    it.each([['undefined', undefined], ['null', null], ['a string', 'x'], ['an empty object', {}], ['a string pixels', { pixels: '640' }], ['a null pixels', { pixels: null }]])('gives null and logs nothing for %s', (_label, payload) => {
        expect(ColumnLayoutMaxInlineSizeDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });
});
