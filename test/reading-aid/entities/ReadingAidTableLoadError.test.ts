import { ReadingAidTableLoadError } from '@src/reading-aid/entities/ReadingAidTableLoadError';

/** `ReadingAidTableLoadError` (`src/reading-aid/entities/ReadingAidTableLoadError.ts`): an error made with `new`, naming the table that could not be loaded. */
describe('ReadingAidTableLoadError', () => {
    it('says which table could not be loaded, under its own name', () => {
        const error = new ReadingAidTableLoadError('dict/some_table.txt');

        expect(error).toBeInstanceOf(Error);
        expect(error).toBeInstanceOf(ReadingAidTableLoadError);
        expect(error.message).toBe('The reading table dict/some_table.txt could not be loaded');
        expect(error.name).toBe('ReadingAidTableLoadError');
    });
});
