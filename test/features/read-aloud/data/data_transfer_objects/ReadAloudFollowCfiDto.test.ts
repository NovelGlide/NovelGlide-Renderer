import { ReadAloudFollowCfiDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudFollowCfiDto';

/** `ReadAloudFollowCfiDto` (`src/features/read-aloud/data/data_transfer_objects/ReadAloudFollowCfiDto.ts`): the message Dart sends, read off the bridge by `parse`. */
describe('ReadAloudFollowCfiDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads a well-formed payload into the Dto', () => {
        const dto = ReadAloudFollowCfiDto.parse({ cfi: 'epubcfi(/6/2)' });

        expect(dto).toBeInstanceOf(ReadAloudFollowCfiDto);
        expect(dto).toMatchObject({ cfi: 'epubcfi(/6/2)' });
    });

    it.each([["undefined", undefined], ["{}", {}], ["{ cfi: '' }", { cfi: '' }], ["{ cfi: 5 }", { cfi: 5 }]])('gives null and logs nothing for %s', (_label, payload) => {
        expect(ReadAloudFollowCfiDto.parse(payload)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });
});
