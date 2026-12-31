/** The book-content stylesheet as compiled CSS, the text the bridge imports. */
export function loadBookContentCss(): string {
    return require('@src/sass/book-content.sass');
}

/** The stylesheet of a pressed link as compiled CSS, the text the bridge imports. */
export function loadBookLinkCss(): string {
    return require('@src/sass/book-link.sass');
}

/** The stylesheet of the page the frames of the book stand in, as compiled CSS. */
export function loadPageCss(): string {
    return require('@src/sass/main.sass');
}

export function removeCssComments(css: string): string {
    return css.replace(/\/\*[\s\S]*?\*\//g, '');
}
