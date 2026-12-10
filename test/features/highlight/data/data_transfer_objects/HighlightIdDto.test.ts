import { HighlightIdDto } from '@src/features/highlight/data/data_transfer_objects/HighlightIdDto';

/** `HighlightIdDto` (`src/features/highlight/data/data_transfer_objects/HighlightIdDto.ts`): the message Dart sends, read off the bridge by `parse`. */
describe('HighlightIdDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads a well-formed payload into the Dto', () => {
        const dto = HighlightIdDto.parse({ id: 'h1' });

        expect(dto).toBeInstanceOf(HighlightIdDto);
        expect(dto).toMatchObject({ id: 'h1' });
    });

    it.each([["undefined", undefined], ["{}", {}], ["{ id: 5 }", { id: 5 }]])('gives null and logs nothing for %s', (_label, payload) => {
        expect(HighlightIdDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });
});
