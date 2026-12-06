/** Hears that a section document loaded in any slot. */
export interface FoliateDocumentLoadedListener {
    /** A section document loaded in any slot, once per document, before its first layout. */
    onDocumentLoaded(doc: Document): void;
}
