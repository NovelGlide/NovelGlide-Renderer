/** One property of an element's `style` attribute, as written there. */
export class TextMarkInlineStyleEntity {
    constructor(
        readonly property: string,
        readonly value: string,
        readonly priority: string,
    ) {}
}
