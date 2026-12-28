/**
 * The class of a `math` element drawn as one picture (`features/formula/`).
 * The book's own MathML is still under it, transparent: it is in no text the
 * reader sees, selects or marks. `book-content.sass` holds its rules.
 */
export const BOOK_TEXT_DRAWN_FORMULA_CLASS = 'reader-formula';

/** Selects every formula drawn as a picture. */
export const BOOK_TEXT_DRAWN_FORMULA_SELECTOR = `math.${BOOK_TEXT_DRAWN_FORMULA_CLASS}`;
