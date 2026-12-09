import { BookTextPositionEntity } from '@src/core/book-text/domain/entities/BookTextPositionEntity';

/** `BookTextPositionEntity` (`src/core/book-text/domain/entities/BookTextPositionEntity.ts`): a class made with `new`, its arguments in field order. */
describe('BookTextPositionEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [document.createTextNode('ab'), 1];
        const entity = new BookTextPositionEntity(...args);

        expect(entity).toBeInstanceOf(BookTextPositionEntity);
        expect(entity.node).toBe(args[0]);
        expect(entity.offset).toBe(args[1]);
    });
});
