import { BookTextGapEntity } from '@src/core/book-text/domain/entities/BookTextGapEntity';

/** `BookTextGapEntity` (`src/core/book-text/domain/entities/BookTextGapEntity.ts`): a class made with `new`, its arguments in field order. */
describe('BookTextGapEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [true, false];
        const entity = new BookTextGapEntity(...args);

        expect(entity).toBeInstanceOf(BookTextGapEntity);
        expect(entity.hasLineBreak).toBe(args[0]);
        expect(entity.hasMarker).toBe(args[1]);
    });
});
