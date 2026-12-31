/** Hears that a section was laid out for the first time in any slot. */
export interface FoliateSectionLaidOutListener {
    /**
     * [doc] was laid out for the first time, once per document: its boxes can
     * be measured, and the view has not gone to a place in it yet.
     */
    onSectionLaidOut(doc: Document): void;
}
