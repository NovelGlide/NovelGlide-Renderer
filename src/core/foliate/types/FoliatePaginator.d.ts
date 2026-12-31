declare module '@foliate/paginator.js' {
    export class Paginator extends HTMLElement {
        static observedAttributes: string[];

        sections: import('./FoliateSection').FoliateSection[];

        bookDir: string;

        open(book: import('./FoliateBook').FoliateBook): void;

        goTo(target: import('./FoliateGoToOptions').FoliateGoToOptions): Promise<void>;

        prev(distance?: number): Promise<void>;

        next(distance?: number): Promise<void>;

        setStyles(styles: string | [string, string]): void;

        getContents(): import('./FoliateLoadedContent').FoliateLoadedContent[];

        scrollToAnchor(anchor: unknown, select?: boolean): Promise<void>;

        /** Goes to the page most in view, up to one page from where it last stood. */
        snap(vx: number, vy: number): void;

        focusView(): void;

        destroy(): void;

        /** Re-render the current view (e.g. after changing column-count attributes). */
        render(): void;

        /** Scroll by (dx, dy) pixels within the paginator container bounds. */
        scrollBy(options?: ScrollToOptions): void;

        scrollBy(dx: number, dy: number): void;

        page: number;

        pages: number;

        size: number;

        /** The side pages follow one another along: `height` in vertical text, else `width`. */
        sideProp: string;

        start: number;

        scrolled: boolean;

        /**
         * The elements under the columns that foliate leaves to its host, made
         * anew at each layout; null before the first and in a scrolled view.
         */
        feet?: HTMLElement[] | null;

        atStart: boolean;

        atEnd: boolean;

        setAttribute(name: string, value: string): void;

        removeAttribute(name: string): void;

        toggleAttribute(name: string, isOn: boolean): void;

        /** The columns a page of the file in view holds (our foliate fork). */
        columnCount?: number;

        /**
         * The width (the height in vertical text) a page of the file in view
         * would have with no cap of its own, as a centered file or one with
         * no spread has (our foliate fork).
         */
        uncappedSize?: number;
    }
}
