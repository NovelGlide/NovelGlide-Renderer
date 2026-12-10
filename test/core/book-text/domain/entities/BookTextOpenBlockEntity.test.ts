import { BookTextBlockEntity } from '@src/core/book-text/domain/entities/BookTextBlockEntity';
import { BookTextGapEntity } from '@src/core/book-text/domain/entities/BookTextGapEntity';
import { BookTextOpenBlockEntity } from '@src/core/book-text/domain/entities/BookTextOpenBlockEntity';
import { BookTextRunEntity } from '@src/core/book-text/domain/entities/BookTextRunEntity';

/** `BookTextOpenBlockEntity` (`src/core/book-text/domain/entities/BookTextOpenBlockEntity.ts`): a class made with `new`; the block it is given, then the two writable fields `hasLineBreak` and `hasMarker`, both starting false. */
describe('BookTextOpenBlockEntity', () => {
    function buildBlock(): BookTextBlockEntity {
        const first = new BookTextRunEntity(new BookTextGapEntity(false, false), document.createTextNode('a'));
        return new BookTextBlockEntity(document.createElement('p'), first, []);
    }

    it('holds the block it is given', () => {
        const block = buildBlock();
        const entity = new BookTextOpenBlockEntity(block);

        expect(entity).toBeInstanceOf(BookTextOpenBlockEntity);
        expect(entity.block).toBe(block);
    });

    it('starts with hasLineBreak and hasMarker both false', () => {
        const entity = new BookTextOpenBlockEntity(buildBlock());

        expect(entity.hasLineBreak).toBe(false);
        expect(entity.hasMarker).toBe(false);
    });

    it('lets hasLineBreak and hasMarker be written, each on its own', () => {
        const entity = new BookTextOpenBlockEntity(buildBlock());

        entity.hasLineBreak = true;
        expect(entity.hasLineBreak).toBe(true);
        expect(entity.hasMarker).toBe(false);

        entity.hasMarker = true;
        expect(entity.hasLineBreak).toBe(true);
        expect(entity.hasMarker).toBe(true);
    });
});
