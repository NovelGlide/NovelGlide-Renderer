import { BookTextEpubMarkerAttributeEntity } from '@src/book-text/entities/BookTextEpubMarkerAttributeEntity';
import { BookTextEpubMarkerTokensEntity } from '@src/book-text/entities/BookTextEpubMarkerTokensEntity';

/** `BookTextEpubMarkerAttributeEntity` (`src/book-text/entities/BookTextEpubMarkerAttributeEntity.ts`): a class made with `new`, its two functions in field order: `read`, then `listTokens`. */
describe('BookTextEpubMarkerAttributeEntity', () => {
    it('holds each argument in its field, in order', () => {
        const element = document.createElement('a');
        element.setAttribute('role', 'doc-noteref');
        const tokens = new BookTextEpubMarkerTokensEntity(['noteref'], ['doc-noteref']);
        const args = [
            (target: Element): string | null => target.getAttribute('role'),
            (from: BookTextEpubMarkerTokensEntity): readonly string[] => from.roles,
        ] as const;
        const entity = new BookTextEpubMarkerAttributeEntity(...args);

        expect(entity).toBeInstanceOf(BookTextEpubMarkerAttributeEntity);
        expect(entity.read).toBe(args[0]);
        expect(entity.listTokens).toBe(args[1]);
        expect(entity.read(element)).toBe('doc-noteref');
        expect(entity.listTokens(tokens)).toEqual(['doc-noteref']);
    });
});
