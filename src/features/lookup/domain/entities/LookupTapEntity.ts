/**
 * A pointer let go of section document [doc] at ([x], [y]) in its frame's
 * client pixels, over [target], the element under the finger (unread here:
 * `LookupDocumentRepository` answers what it is).
 */
export class LookupTapEntity {
    constructor(
        readonly doc: Document,
        readonly x: number,
        readonly y: number,
        readonly target: EventTarget | null,
    ) {}
}
