import { BookTextEpubMarkerTokensEntity } from '@src/book-text/entities/BookTextEpubMarkerTokensEntity';

/** `BookTextEpubMarkerTokensEntity` (`src/book-text/entities/BookTextEpubMarkerTokensEntity.ts`): a class made with `new`, its arguments in field order. */
describe('BookTextEpubMarkerTokensEntity', () => {
    it('holds each argument in its field, in order', () => {
        const args = [['noteref'], ['doc-noteref']];
        const entity = new BookTextEpubMarkerTokensEntity(...args);

        expect(entity).toBeInstanceOf(BookTextEpubMarkerTokensEntity);
        expect(entity.types).toBe(args[0]);
        expect(entity.roles).toBe(args[1]);
    });
});
