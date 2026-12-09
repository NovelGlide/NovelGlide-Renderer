export interface FoliateBook {
    metadata: import('./FoliateMetadata').FoliateMetadata;
    toc: FoliateTocItem[] | null | undefined;
    pageList?: FoliateTocItem[];
    dir: string;
    sections: import('./FoliateSection').FoliateSection[];
    rendition?: import('./FoliateRendition').FoliateRendition;
    splitTOCHref?(href: string): Promise<[string, string] | null>;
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
    href: string;
    id?: number;
    subitems?: FoliateTocItem[];
}
