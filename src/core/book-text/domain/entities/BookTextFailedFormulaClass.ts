/**
 * The class a formula drawn as a picture has besides its own
 * (`BookTextDrawnFormulaClass`) when the picture is only the text that says it
 * can't be shown.
 */
export const BOOK_TEXT_FAILED_FORMULA_CLASS = 'reader-formula-failed';

/** Selects every formula that shows that text. */
export const BOOK_TEXT_FAILED_FORMULA_SELECTOR = `math.${BOOK_TEXT_FAILED_FORMULA_CLASS}`;
