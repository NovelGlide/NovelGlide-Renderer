import { BookTextReadingEntity } from '@src/core/book-text/domain/entities/BookTextReadingEntity';

/** `BookTextReadingEntity` (`src/core/book-text/domain/entities/BookTextReadingEntity.ts`): a class made with `new`, its arguments in field order. */
describe('BookTextReadingEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = ['ab', []];
        const entity = new BookTextReadingEntity(...args);

        expect(entity).toBeInstanceOf(BookTextReadingEntity);
        expect(entity.text).toBe(args[0]);
        expect(entity.positions).toBe(args[1]);
    });
});
