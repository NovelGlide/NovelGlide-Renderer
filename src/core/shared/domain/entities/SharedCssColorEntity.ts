/** `rgb(r, g, b)` or `rgba(r, g, b, a)`: how a browser writes a computed sRGB colour. */
const RGB_COLOR = /^rgba?\(\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\s*\)$/;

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

    /**
     * Whether nothing under the colour shows; false for a notation other than
     * `rgb()` and `rgba()`.
     */
    get isOpaque(): boolean {
        const match = RGB_COLOR.exec(this.value);
        return match !== null && Number(match[4] ?? 1) === 1;
    }

    /**
     * The WCAG contrast ratio, 1 to 21, of this colour and [other] once both
     * are inverted, alpha left out; null when either isn't written as `rgb()`
     * or `rgba()`.
     */
    measureInvertedContrastWith(other: SharedCssColorEntity): number | null {
        const own = this._measureInvertedLuminance();
        const others = other._measureInvertedLuminance();
        return own === null || others === null
            ? null
            : (Math.max(own, others) + 0.05) / (Math.min(own, others) + 0.05);
    }

    /** The opaque negative of this colour; null when it isn't written as `rgb()` or `rgba()`. */
    buildNegative(): SharedCssColorEntity | null {
        const match = RGB_COLOR.exec(this.value);
        return match === null
            ? null
            : new SharedCssColorEntity(
                `rgb(${match.slice(1, 4).map((channel) => 255 - Number(channel)).join(', ')})`,
            );
    }

    /** The WCAG relative luminance, 0 to 1, of the colour's negative. */
    private _measureInvertedLuminance(): number | null {
        const match = RGB_COLOR.exec(this.value);
        if (match === null) {
            return null;
        }
        const [red, green, blue] = match.slice(1, 4).map((channel) => {
            const negative = 255 - Math.round(Number(channel));
            const level = negative / 255;
            // 10 of 255 is the last step of the curve's straight start, up to 0.04045.
            return negative <= 10 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    }
}
