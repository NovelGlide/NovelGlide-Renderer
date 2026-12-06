import { BookTextReadingEntity } from '@src/book-text/entities/BookTextReadingEntity';

/** `BookTextReadingEntity` (`src/book-text/entities/BookTextReadingEntity.ts`): a class made with `new`, its arguments in field order. */
describe('BookTextReadingEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = ['ab', []];
        const entity = new BookTextReadingEntity(...args);

        expect(entity).toBeInstanceOf(BookTextReadingEntity);
        expect(entity.text).toBe(args[0]);
        expect(entity.positions).toBe(args[1]);
    });
});
