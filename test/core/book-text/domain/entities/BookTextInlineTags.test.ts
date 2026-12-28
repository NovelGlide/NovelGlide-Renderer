import { BOOK_TEXT_INLINE_TAGS } from '@src/core/book-text/domain/entities/BookTextInlineTags';

/** `BOOK_TEXT_INLINE_TAGS` (`src/core/book-text/domain/entities/BookTextInlineTags.ts`): the elements that sit inside a line of a book's text. */
describe('BOOK_TEXT_INLINE_TAGS', () => {
    // Frozen: cached audio is matched by sentence text, which these tags decide.
    it('[S10] holds exactly the tags read-aloud reads across', () => {
        expect([...BOOK_TEXT_INLINE_TAGS].sort()).toEqual([
            'a', 'abbr', 'b', 'bdi', 'bdo', 'big', 'cite', 'code', 'data', 'del', 'dfn', 'em',
            'font', 'i', 'ins', 'kbd', 'label', 'mark', 'q', 'rb', 'ruby', 's', 'samp', 'small',
            'span', 'strike', 'strong', 'sub', 'sup', 'time', 'tt', 'u', 'var',
        ]);
    });
});
