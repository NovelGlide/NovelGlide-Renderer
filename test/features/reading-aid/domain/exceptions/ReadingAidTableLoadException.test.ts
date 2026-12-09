import { ReadingAidTableLoadException } from '@src/features/reading-aid/domain/exceptions/ReadingAidTableLoadException';

/** `ReadingAidTableLoadException` (`src/features/reading-aid/domain/exceptions/ReadingAidTableLoadException.ts`): an error made with `new`, naming the table that could not be loaded. */
describe('ReadingAidTableLoadException', () => {
    it('says which table could not be loaded, under its own name', () => {
        const error = new ReadingAidTableLoadException('dict/some_table.txt');

        expect(error).toBeInstanceOf(Error);
        expect(error).toBeInstanceOf(ReadingAidTableLoadException);
        expect(error.message).toBe('The reading table dict/some_table.txt could not be loaded');
        expect(error.name).toBe('ReadingAidTableLoadException');
    });
});
