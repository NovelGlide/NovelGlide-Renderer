/** What `TOCProgress.init` takes. */
export interface FoliateTocProgressOptions {
    toc: import('./FoliateBook').FoliateTocItem[];
    ids: string[];
    splitHref: (href: string) => Promise<[string, string] | null>;
    getFragment: (doc: Document, fragment: string) => Element | null;
}
