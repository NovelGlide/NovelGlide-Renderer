import { BookTextGapEntity } from '@src/core/book-text/domain/entities/BookTextGapEntity';
import { BookTextRunEntity } from '@src/core/book-text/domain/entities/BookTextRunEntity';
import { BookTextBlockEntity } from '@src/core/book-text/domain/entities/BookTextBlockEntity';

/** `BookTextBlockEntity` (`src/core/book-text/domain/entities/BookTextBlockEntity.ts`): a class made with `new`, its arguments in field order. */
describe('BookTextBlockEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [document.createElement('p'), document.createTextNode('a'), [new BookTextRunEntity(new BookTextGapEntity(false, false), document.createTextNode('b'))]] as const;
        const entity = new BookTextBlockEntity(...args);

        expect(entity).toBeInstanceOf(BookTextBlockEntity);
        expect(entity.container).toBe(args[0]);
        expect(entity.first).toBe(args[1]);
        expect(entity.rest).toBe(args[2]);
    });
});
