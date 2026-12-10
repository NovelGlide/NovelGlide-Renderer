declare module '@foliate/footnotes.js' {
    export class FootnoteHandler extends EventTarget {
        detectFootnotes: boolean;

        handle(book: import('./FoliateBook').FoliateBook, event: Event): Promise<void> | undefined;
    }
}
