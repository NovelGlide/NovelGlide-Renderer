/** Who is told that a section document may be laid out differently now. */
export interface WideContentLayoutListener {
    onDocumentLayoutChanged(doc: Document): void;
}
