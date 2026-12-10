/**
 * The sentence a voice reads now, from [startCfi] to [endCfi], and the element [elementId] names
 * when Flutter reads by element (a media overlay), null when it does not.
 */
export class ReadAloudHighlightEntity {
    constructor(
        readonly startCfi: string,
        readonly endCfi: string,
        readonly elementId: string | null,
    ) {}
}
