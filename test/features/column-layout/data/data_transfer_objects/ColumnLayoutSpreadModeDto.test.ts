import { ColumnLayoutSpreadModeDto } from '@src/features/column-layout/data/data_transfer_objects/ColumnLayoutSpreadModeDto';
import { ColumnLayoutSpreadModeEnum } from '@src/features/column-layout/domain/entities/ColumnLayoutSpreadModeEnum';

/** `ColumnLayoutSpreadModeDto` (`src/features/column-layout/data/data_transfer_objects/ColumnLayoutSpreadModeDto.ts`): the message Dart sends, read off the bridge by `parse`. Only `spread` is Spread; any other mode is Single. */
describe('ColumnLayoutSpreadModeDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads spread as Spread', () => {
        const dto = ColumnLayoutSpreadModeDto.parse({ mode: 'spread' });

        expect(dto).toBeInstanceOf(ColumnLayoutSpreadModeDto);
        expect(dto?.mode).toBe(ColumnLayoutSpreadModeEnum.Spread);
    });

    it('reads single as Single', () => {
        const dto = ColumnLayoutSpreadModeDto.parse({ mode: 'single' });

        expect(dto).toBeInstanceOf(ColumnLayoutSpreadModeDto);
        expect(dto?.mode).toBe(ColumnLayoutSpreadModeEnum.Single);
    });

    it.each([['3', 3], ['an empty string', ''], ['triple', 'triple'], ['Spread in capitals', 'Spread'], ['null', null], ['a missing mode', undefined]])('reads a mode of %s as Single and logs nothing', (_label, mode) => {
        const dto = ColumnLayoutSpreadModeDto.parse({ mode });

        expect(dto).toBeInstanceOf(ColumnLayoutSpreadModeDto);
        expect(dto?.mode).toBe(ColumnLayoutSpreadModeEnum.Single);
        expect(warn).not.toHaveBeenCalled();
    });

    it.each([['undefined', undefined], ['null', null], ['a string', 'spread'], ['a number', 3]])('gives null and logs nothing when data is %s, not an object', (_label, payload) => {
        expect(ColumnLayoutSpreadModeDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });
});
