/**
 * Type declarations for foliate-js modules.
 * @see https://github.com/johnfactotum/foliate-js
 */

declare module '@foliate/view.js' {
    export class View extends HTMLElement {
        book: import('./FoliateBook').FoliateBook;

        renderer: import('@foliate/paginator.js').Paginator;

        lastLocation: RelocateDetail | null;

        isFixedLayout: boolean;

        language: import('./FoliateLanguage').FoliateLanguage;

        /** The EPUB Media Overlay engine — only present when the opened book declares one. */
        mediaOverlay: MediaOverlay | null;

        /**
         * Opens a book already built and `init()`ed. Declared for the book only:
         * given a `File`, a `Blob` or a URL, foliate would fetch the whole file
         * and unzip it in the page with zip.js, which holds nothing to a limit.
         */
        open(book: import('./FoliateBook').FoliateBook): Promise<void>;

        init(opts: import('./FoliateInitOptions').FoliateInitOptions): Promise<void>;

        close(): void;

        goTo(target: string | number): Promise<import('./FoliateNavigationTarget').FoliateNavigationTarget | undefined>;

        goToFraction(frac: number): Promise<void>;

        prev(distance?: number): Promise<void>;

        next(distance?: number): Promise<void>;

        getCFI(index: number, range?: Range): string;

        /**
         * The TOC and page-list entries foliate places at `range` in section `index`,
         * or at the section's first entry without a range.
         */
        getProgressOf(index: number, range?: Range): ProgressOfDetail;

        resolveCFI(cfi: string): import('./FoliateCfiTarget').FoliateCfiTarget;

        resolveNavigation(
            target: string | number | import('./FoliateFractionTarget').FoliateFractionTarget,
        ): import('./FoliateNavigationTarget').FoliateNavigationTarget | undefined;

        search(opts: SearchOptions): AsyncGenerator<SearchResult | 'done'>;

        clearSearch(): void;

        addAnnotation(
            annotation: FoliateAnnotation,
            remove?: boolean,
        ): Promise<import('./FoliateAnnotationLocation').FoliateAnnotationLocation | undefined>;

        deleteAnnotation(
            annotation: FoliateAnnotation,
        ): Promise<import('./FoliateAnnotationLocation').FoliateAnnotationLocation | undefined>;

        /**
         * Start narration for the section currently in view. Rejects if the SMIL fails to
         * load. Only call when `mediaOverlay` is non-null (else the engine throws).
         */
        startMediaOverlay(): Promise<void>;

        addEventListener(
            type: 'relocate',
            listener: (e: CustomEvent<RelocateDetail>) => void,
            options?: boolean | AddEventListenerOptions,
        ): void;

        addEventListener(
            type: 'load',
            listener: (e: CustomEvent<LoadDetail>) => void,
            options?: boolean | AddEventListenerOptions,
        ): void;

        addEventListener(
            type: 'create-overlay',
            listener: (e: CustomEvent<import('./FoliateOverlayDetail').FoliateOverlayDetail>) => void,
            options?: boolean | AddEventListenerOptions,
        ): void;

        addEventListener(
            type: 'draw-annotation',
            listener: (e: CustomEvent<DrawAnnotationDetail>) => void,
            options?: boolean | AddEventListenerOptions,
        ): void;

        addEventListener(
            type: 'show-annotation',
            listener: (e: CustomEvent<import('./FoliateShowAnnotationDetail').FoliateShowAnnotationDetail>) => void,
            options?: boolean | AddEventListenerOptions,
        ): void;

        addEventListener(
            type: string,
            listener: EventListenerOrEventListenerObject,
            options?: boolean | AddEventListenerOptions,
        ): void;
    }

    /**
     * EPUB Media Overlay narration engine (foliate-js `epub.js` `class MediaOverlay`).
     * Extends `EventTarget`, so it dispatches `'highlight'` / `'unhighlight'` / `'error'`
     * CustomEvents consumable via the inherited `addEventListener`.
     */
    export interface MediaOverlay extends EventTarget {
        start(
            sectionIndex: number,
            filter?: (item: unknown, index: number, items: unknown[]) => boolean,
        ): Promise<void>;
        pause(): void;
        resume(): void;
        stop(): void;
        prev(): void;
        next(): void;
        setVolume(volume: number): void;
        setRate(rate: number): void;
    }

    export interface RelocateDetail {
        fraction: number;
        section?: import('./FoliateSectionPosition').FoliateSectionPosition;
        location?: import('./FoliateLocationPosition').FoliateLocationPosition;
        time?: import('./FoliateTimePosition').FoliateTimePosition;
        tocItem?: import('./FoliateBook').FoliateTocItem;
        pageItem?: import('./FoliateBook').FoliateTocItem;
        cfi: string;
        range: Range;
    }

    /**
     * `null`: no entry at or before the section. `undefined`: foliate tracks no
     * TOC progress for the book (its format has no TOC hrefs to split).
     */
    export interface ProgressOfDetail {
        tocItem: import('./FoliateBook').FoliateTocItem | null | undefined;
        pageItem: import('./FoliateBook').FoliateTocItem | null | undefined;
    }

    export interface LoadDetail {
        doc: Document;
        index: number;
    }

    export interface FoliateAnnotation {
        value: string;
        color?: string;
        [key: string]: unknown;
    }

    export interface DrawAnnotationDetail {
        draw: (
            func: import('@foliate/overlayer.js').OverlayerDrawFn,
            opts?: Record<string, unknown>,
        ) => void;
        annotation: FoliateAnnotation;
        doc: Document;
        range: Range;
    }

    export interface SearchOptions {
        query: string;
        index?: number;
        matchCase?: boolean;
        matchDiacritics?: boolean;
        matchWholeWords?: boolean;
        /** Draws a match on the overlay; an outline when left out. */
        draw?: import('@foliate/overlayer.js').OverlayerDrawFn;
    }

    export interface SearchResult {
        index?: number;
        label?: string;
        subitems?: import('./FoliateSearchSubitem').FoliateSearchSubitem[];
        cfi?: string;
        excerpt?: SearchExcerpt;
        progress?: number;
    }

    export interface SearchExcerpt {
        pre: string;
        match: string;
        post: string;
    }
}
