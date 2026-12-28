/**
 * A CSS [property] a shrunk piece of content is given another value of: what
 * the book's own `style` attribute says of it on [element] ([ownValue], empty
 * for nothing, and [ownPriority]), and for a size that shrinks what it comes to
 * unshrunk, in px ([ownPixels], 0 for any other property).
 */
export class WideContentStyleEntity {
    constructor(
        readonly element: HTMLElement | MathMLElement,
        readonly property: string,
        readonly ownValue: string,
        readonly ownPriority: string,
        readonly ownPixels: number,
    ) {}
}
