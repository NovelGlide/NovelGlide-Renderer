/**
 * A reader's highlight: [id] is Flutter's, [cfi] and [endCfi] bound the text,
 * [color] is a CSS colour and [style] names how it is drawn.
 */
export class HighlightEntity {
    constructor(
        readonly id: string,
        readonly cfi: string,
        readonly endCfi: string,
        readonly color: string,
        readonly style: string,
    ) {}
}
