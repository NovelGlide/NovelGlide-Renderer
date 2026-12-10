import { HighlightDto } from '@src/features/highlight/data/data_transfer_objects/HighlightDto';

/** `HighlightDto` (`src/features/highlight/data/data_transfer_objects/HighlightDto.ts`): the message Dart sends, read off the bridge by `parse`. */
describe('HighlightDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads a well-formed payload into the Dto', () => {
        const dto = HighlightDto.parse({ id: 'h1', cfi: 'epubcfi(/6/2)', endCfi: 'epubcfi(/6/4)', color: '#ff0', style: 'highlight' });

        expect(dto).toBeInstanceOf(HighlightDto);
        expect(dto).toMatchObject({ id: 'h1', cfi: 'epubcfi(/6/2)', endCfi: 'epubcfi(/6/4)', color: '#ff0', style: 'highlight' });
    });

    it.each([["undefined", undefined], ["{}", {}], ["{ id: 'h1' }", { id: 'h1' }]])('gives null and logs nothing for %s', (_label, payload) => {
        expect(HighlightDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });

    it.each(['id', 'cfi', 'endCfi', 'color', 'style'])('gives null for a payload that lacks only its %s', (field) => {
        const payload: Record<string, string> = {
            id: 'h1', cfi: 'epubcfi(/6/2)', endCfi: 'epubcfi(/6/4)', color: '#ff0', style: 'highlight',
        };
        delete payload[field];

        expect(HighlightDto.parse(payload)).toBeNull();
    });
});
