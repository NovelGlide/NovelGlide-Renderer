/**
 * Where a navigation lands: the [key] that identifies it and the [anchor]
 * that resolves it in the destination document.
 */
export class ReadAloudFollowTargetEntity {
    constructor(
        readonly key: string,
        readonly anchor: (doc: Document) => Element | Range | undefined,
    ) {}
}
