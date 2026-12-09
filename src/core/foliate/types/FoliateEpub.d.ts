declare module '@foliate/epub.js' {
    import type { FoliateBook } from '@src/core/foliate/types/FoliateBook';
    import type { FoliateEpubResources } from '@src/core/foliate/types/FoliateEpubResources';
    import type { FoliateEpubSection } from '@src/core/foliate/types/FoliateEpubSection';

    /** A file the package document lists, as `resources` finds it by name. */
    export interface EpubManifestItem {
        readonly href: string;
        readonly mediaType: string;
    }

    /**
     * The book `EPUB.init()` builds, as `View.open` takes it. A section's `id`
     * is its manifest item's `href`, so `resources` finds the item behind any
     * section; every section parses its document with `createDocument`.
     */
    export interface EpubBook extends FoliateBook {
        sections: FoliateEpubSection[];
        resources: FoliateEpubResources;
    }

    /**
     * What foliate's `EPUB` reads a book through, by the entry's name inside the
     * ZIP. `getSize` is called synchronously while `init()` builds the sections;
     * `loadText` / `loadBlob` answer null for a name the book does not hold, which
     * `init()` relies on for the optional files it probes (`encryption.xml`, the
     * display options).
     */
    export interface EpubEntryLoader {
        loadText(name: string): Promise<string | null>;
        loadBlob(name: string, type?: string): Promise<Blob | null>;
        getSize(name: string): number;
    }

    /**
     * The `detail` of the `data` event a book's `transformTarget` dispatches for
     * each entry it turns into a `blob:` URL — a section's document and every
     * resource the document pulls in. `data` is the content, or a promise of it
     * that rejects when the entry failed to load; a listener may replace it, and
     * the URL is made from whatever it holds once the listeners return.
     */
    export interface EpubEntryDataDetail {
        readonly name: string;
        data: unknown;
        type: string;
    }

    export class EPUB {
        constructor(loader: EpubEntryLoader);

        init(): Promise<EpubBook>;
    }
}
