/**
 * A layer of marks over the book's text. Its value is the prefix of its
 * overlayer keys.
 */
export enum TextMarkLayerEnum {
    ReadAloud = 'ng-read-aloud',
    /** The reader's highlight picked for editing. */
    PickedHighlight = 'ng-picked-highlight',
}
