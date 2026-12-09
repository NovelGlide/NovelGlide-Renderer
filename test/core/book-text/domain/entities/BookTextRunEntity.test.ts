import { BookTextGapEntity } from '@src/core/book-text/domain/entities/BookTextGapEntity';
import { BookTextRunEntity } from '@src/core/book-text/domain/entities/BookTextRunEntity';

/** `BookTextRunEntity` (`src/core/book-text/domain/entities/BookTextRunEntity.ts`): a class made with `new`, its arguments in field order. */
describe('BookTextRunEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [new BookTextGapEntity(false, true), document.createTextNode('a')];
        const entity = new BookTextRunEntity(...args);

        expect(entity).toBeInstanceOf(BookTextRunEntity);
        expect(entity.gapBefore).toBe(args[0]);
        expect(entity.node).toBe(args[1]);
    });
});
