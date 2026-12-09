import { HighlightListDto } from '@src/features/highlight/data/data_transfer_objects/HighlightListDto';
import { HighlightDto } from '@src/features/highlight/data/data_transfer_objects/HighlightDto';

/** `HighlightListDto` (`src/features/highlight/data/data_transfer_objects/HighlightListDto.ts`): the message Dart sends, read off the bridge by `parse`. */
describe('HighlightListDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads a well-formed payload into the Dto', () => {
        const dto = HighlightListDto.parse({ highlights: [] });

        expect(dto).toBeInstanceOf(HighlightListDto);
        expect(dto).toMatchObject({ highlights: [] });
    });

    it.each([["undefined", undefined], ["{}", {}], ["{ highlights: 'x' }", { highlights: 'x' }]])('gives null and logs nothing for %s', (_label, payload) => {
        expect(HighlightListDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });

    it('reads each entry of highlights into a HighlightDto', () => {
        const dto = HighlightListDto.parse({ highlights: [{ id: 'h1', cfi: 'a', endCfi: 'b', color: 'c', style: 'highlight' }] });

        expect(dto?.highlights).toHaveLength(1);
        expect(dto?.highlights[0]).toBeInstanceOf(HighlightDto);
        expect(dto?.highlights[0]).toMatchObject({ id: 'h1', cfi: 'a', endCfi: 'b', color: 'c', style: 'highlight' });
    });

    // Every entry is checked before any is read: the list is read whole or not at all.
    it.each([['null', null], ['a string', 'x'], ['an entry without a cfi', { id: 'h1', endCfi: 'b', color: 'c', style: 'highlight' }]])('gives null for the whole list and logs nothing when one entry is %s', (_label, bad) => {
        const good = { id: 'h1', cfi: 'a', endCfi: 'b', color: 'c', style: 'highlight' };

        expect(HighlightListDto.parse({ highlights: [good, bad] })).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });
});
