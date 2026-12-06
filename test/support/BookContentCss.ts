/** The book-content stylesheet as compiled CSS, the text the bridge imports. */
export function loadBookContentCss(): string {
    return require('@src/sass/book-content.sass');
}

export function removeCssComments(css: string): string {
    return css.replace(/\/\*[\s\S]*?\*\//g, '');
}
