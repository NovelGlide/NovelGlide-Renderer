import type { BookTextEpubMarkerTokensEntity } from './BookTextEpubMarkerTokensEntity';

/**
 * One attribute a marker is written in: [read] gives its value on an element,
 * and [listTokens] the tokens of a kind that are written in it.
 */
export class BookTextEpubMarkerAttributeEntity {
    constructor(
        readonly read: (element: Element) => string | null,
        readonly listTokens: (tokens: BookTextEpubMarkerTokensEntity) => readonly string[],
    ) {}
}
