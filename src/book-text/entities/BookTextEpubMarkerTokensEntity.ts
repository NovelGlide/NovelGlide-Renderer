/**
 * The values that mark an element as one kind: its `epub:type` [types] (EPUB 3
 * Structural Semantics Vocabulary) and its DPUB-ARIA [roles]. A notes
 * container is a kind of its own, never the kind of its notes.
 */
export class BookTextEpubMarkerTokensEntity {
    constructor(
        readonly types: readonly string[],
        readonly roles: readonly string[],
    ) {}
}
