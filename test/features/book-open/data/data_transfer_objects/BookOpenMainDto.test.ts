import { BookOpenMainDto } from '@src/features/book-open/data/data_transfer_objects/BookOpenMainDto';

/** `BookOpenMainDto` (`src/features/book-open/data/data_transfer_objects/BookOpenMainDto.ts`): the message Dart sends, read off the bridge by `parse`. */
describe('BookOpenMainDto.parse', () => {
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warn.mockRestore();
    });

    it('reads a well-formed payload into the Dto', () => {
        const dto = BookOpenMainDto.parse({ destination: 'epubcfi(/6/2)' });

        expect(dto).toBeInstanceOf(BookOpenMainDto);
        expect(dto).toMatchObject({ destination: 'epubcfi(/6/2)' });
    });

    it('reads a payload with no destination as a Dto with a null destination', () => {
        for (const payload of [undefined, {}, null, { destination: null }]) {
            const dto = BookOpenMainDto.parse(payload);
            expect(dto).toBeInstanceOf(BookOpenMainDto);
            expect(dto?.destination).toBeNull();
        }
        expect(warn).not.toHaveBeenCalled();
    });

    it('keeps an empty-string destination in the Dto', () => {
        expect(BookOpenMainDto.parse({ destination: '' }).destination).toBe('');
    });

    it('reads a destination that is no string as a null destination', () => {
        expect(BookOpenMainDto.parse({ destination: 5 }).destination).toBeNull();
    });
});
