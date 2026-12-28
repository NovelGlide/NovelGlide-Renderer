declare module '@foliate/footnotes.js' {
    export class FootnoteHandler extends EventTarget {
        detectFootnotes: boolean;

        /**
         * Opens the note when the link of [event] is a footnote's, and does
         * nothing (undefined) when it isn't. [book] is asked for the note's
         * place first, and may answer later.
         */
        handle(
            book: import('./FoliateBook').FoliateBook | {
                resolveHref(href: string): Promise<import('./FoliateHrefTarget').FoliateHrefTarget | null>;
            },
            event: Event,
        ): Promise<void> | undefined;
    }
}
