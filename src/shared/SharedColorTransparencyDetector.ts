/**
 * Tells whether a computed colour is fully transparent. A browser writes a
 * computed colour with alpha as `rgba(r, g, b, a)`, and alpha 0 is transparent
 * whatever the red, green and blue.
 */
export class SharedColorTransparencyDetector {
    isTransparent(computedColor: string): boolean {
        return /^rgba\(.*,\s*0\)$/.test(computedColor);
    }
}
