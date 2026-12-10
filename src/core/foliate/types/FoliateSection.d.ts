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
}
