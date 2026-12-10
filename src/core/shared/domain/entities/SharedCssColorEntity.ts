/**
 * A computed CSS colour, as `getComputedStyle` writes it. A browser writes a
 * computed colour with alpha as `rgba(r, g, b, a)`, and alpha 0 is
 * transparent whatever the red, green and blue.
 */
export class SharedCssColorEntity {
    constructor(readonly value: string) {}

    /** Whether the colour is fully transparent: alpha 0. */
    get isFullyTransparent(): boolean {
        return /^rgba\(.*,\s*0\)$/.test(this.value);
    }
}
