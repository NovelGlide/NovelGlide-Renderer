import { BookTextGapEntity } from '@src/book-text/entities/BookTextGapEntity';
import { BookTextRunEntity } from '@src/book-text/entities/BookTextRunEntity';

/** `BookTextRunEntity` (`src/book-text/entities/BookTextRunEntity.ts`): a class made with `new`, its arguments in field order. */
describe('BookTextRunEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [new BookTextGapEntity(false, true), document.createTextNode('a')];
        const entity = new BookTextRunEntity(...args);

        expect(entity).toBeInstanceOf(BookTextRunEntity);
        expect(entity.gapBefore).toBe(args[0]);
        expect(entity.node).toBe(args[1]);
    });
});
