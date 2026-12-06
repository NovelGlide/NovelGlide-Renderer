import { BookTextGapEntity } from '@src/book-text/entities/BookTextGapEntity';
import { BookTextRunEntity } from '@src/book-text/entities/BookTextRunEntity';
import { BookTextBlockEntity } from '@src/book-text/entities/BookTextBlockEntity';

/** `BookTextBlockEntity` (`src/book-text/entities/BookTextBlockEntity.ts`): a class made with `new`, its arguments in field order. */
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
