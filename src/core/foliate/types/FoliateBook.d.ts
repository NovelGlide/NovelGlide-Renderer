export interface FoliateBook {
    metadata: import('./FoliateMetadata').FoliateMetadata;
    toc: FoliateTocItem[] | null | undefined;
    pageList?: FoliateTocItem[];
    dir: string;
    sections: import('./FoliateSection').FoliateSection[];
    rendition?: import('./FoliateRendition').FoliateRendition;
    /** The section id [href] names, then the fragment when it has one; empty for no href. */
    splitTOCHref?(href: string): string[];
    getTOCFragment?(doc: Document, fragment: string): Element | null;
    resolveHref(href: string): import('./FoliateHrefTarget').FoliateHrefTarget | null;
    resolveCFI?(cfi: string): import('./FoliateCfiTarget').FoliateCfiTarget;
    isExternal?(href: string): boolean;
    landmarks?: import('./FoliateLandmark').FoliateLandmark[];
    media?: import('./FoliateMediaClasses').FoliateMediaClasses;
    getMediaOverlay?(): unknown;
    transformTarget?: EventTarget;
}

export interface FoliateTocItem {
    label: string;
    /** Null for an entry that links nowhere (an EPUB 3 `<span>` heading). */
    href: string | null;
    id?: number;
    subitems?: FoliateTocItem[];
}
