/** One spine section of a book foliate has opened. */
export interface FoliateSection {
    id: string;
    cfi?: string;
    size: number;
    linear?: string;
    load(): Promise<string | null>;
    unload?(): void;
    createDocument?(): Promise<Document>;
    resolveHref?(href: string): string;
    mediaOverlay?: unknown;
    /**
     * How the file is laid out, its itemref's `rendition:layout-*` or the
     * book's own (our foliate fork, EPUB only): `pre-paginated` or `reflowable`.
     */
    layout?: string;
    /** The itemref's `rendition:spread-*` (`none`, `both` …); undefined when it asks for none. */
    spread?: string;
    /** The itemref's `page-spread-*`: `left`, `right` or `center`. */
    pageSpread?: string;
    /**
     * Whether [pageSpread] was set by Apple's `open-to-spread` option, not by
     * the itemref (our foliate fork).
     */
    pageSpreadFromDisplayOptions?: boolean;
}
