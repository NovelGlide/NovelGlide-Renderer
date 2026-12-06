/** Hears that the view in viewport loaded a section. */
export interface FoliateActiveSectionLoadedListener {
    /**
     * The view in viewport loaded [doc], section [index]: on its own load and on
     * every chapter swap, which replays one. The bridge adds its `link` listener
     * after this returns.
     */
    onActiveSectionLoaded(doc: Document, index: number): void;
}
