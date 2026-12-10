/**
 * Where an href leads: the section [index] and the [anchor] that answers the
 * element the fragment names, null when the document has none, and 0 (the
 * section's start) for an href with no fragment.
 */
export interface FoliateHrefTarget {
    index: number;
    anchor: (doc: Document) => Element | null | 0;
}
