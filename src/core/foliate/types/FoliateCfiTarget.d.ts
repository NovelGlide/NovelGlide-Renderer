/** Where a CFI leads: the section [index] and the [anchor] that answers its range. */
export interface FoliateCfiTarget {
    index: number;
    anchor: (doc: Document) => Range;
}
