/** `rgb(r, g, b)` or `rgba(r, g, b, a)`: how a browser writes a computed sRGB colour. */
const RGB_COLOR = /^rgba?\(\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\s*\)$/;

/** `#rrggbb`, how the host writes a highlight's colour. */
const HEX_COLOR = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i;

/** The most the channels of a black, white or grey differ from one another. */
const MAX_GREY_SPREAD = 15;

/** In how many steps a colour moves to black or white while a clear one is looked for. */
const CLEARING_STEPS = 50;

/**
 * A CSS colour, as `getComputedStyle` or the host writes it. A browser writes a
 * computed colour with alpha as `rgba(r, g, b, a)`, and alpha 0 is
 * transparent whatever the red, green and blue.
 */
export class SharedCssColorEntity {
    /** Red, green and blue, 0 to 255, and alpha, 0 to 1; null for any other notation. */
    private readonly _channels: readonly number[] | null;

    constructor(readonly value: string) {
        this._channels = this._readChannels(value);
    }

    /** Whether the colour is fully transparent: alpha 0. */
    get isFullyTransparent(): boolean {
        return /^rgba\(.*,\s*0\)$/.test(this.value);
    }

    /** Whether nothing under the colour shows; false for a notation it can't read. */
    get isOpaque(): boolean {
        return this._channels?.[3] === 1;
    }

    /** Red, green and blue, 0 to 255; null for a notation it can't read. */
    get rgb(): readonly number[] | null {
        return this._channels?.slice(0, 3) ?? null;
    }

    /** From 0, transparent, to 1; 0 for a notation it can't read. */
    get alpha(): number {
        return this._channels?.[3] ?? 0;
    }

    /** Whether the colour is black, white or grey, with no hue to speak of. */
    get isGrey(): boolean {
        const rgb = this.rgb ?? [];
        return Math.max(...rgb) - Math.min(...rgb) <= MAX_GREY_SPREAD;
    }

    /**
     * The WCAG contrast ratio, 1 to 21, of this colour and [other], alpha left
     * out; null when either is written in a notation it can't read.
     */
    measureContrastWith(other: SharedCssColorEntity): number | null {
        return this._measureContrast(this.rgb, other.rgb);
    }

    /**
     * The WCAG contrast ratio, 1 to 21, of this colour and [other] once both
     * are inverted, alpha left out; null when either is written in a notation
     * it can't read.
     */
    measureInvertedContrastWith(other: SharedCssColorEntity): number | null {
        return this._measureContrast(this._buildNegativeRgb(), other._buildNegativeRgb());
    }

    /**
     * How different this colour looks from [other], alpha left out: their
     * distance in Oklab, 1 from black to white. Unlike the contrast ratio it
     * tells a yellow from the white beside it. 0 when either can't be read.
     */
    measureDifferenceFrom(other: SharedCssColorEntity): number {
        const { rgb } = this;
        const otherRgb = other.rgb;
        if (rgb === null || otherRgb === null) {
            return 0;
        }
        const otherLab = this._convertToOklab(otherRgb);
        return Math.hypot(...this._convertToOklab(rgb).map((part, i) => part - otherLab[i]));
    }

    /** The opaque negative of this colour; null when it can't be read. */
    buildNegative(): SharedCssColorEntity | null {
        const negative = this._buildNegativeRgb();
        return negative === null ? null : this._buildColor(negative, 1);
    }

    /** What shows where this colour is painted over [under]; [under] when it can't be read. */
    buildOver(under: SharedCssColorEntity): SharedCssColorEntity {
        const { rgb, alpha } = this;
        const underRgb = under.rgb;
        if (rgb === null || underRgb === null) {
            return rgb === null ? under : this;
        }
        const shownAlpha = alpha + under.alpha * (1 - alpha);
        const share = shownAlpha === 0 ? 0 : alpha / shownAlpha;
        return this._buildColor(this._mix(underRgb, rgb, share), shownAlpha);
    }

    /**
     * This colour, opaque, with [share] (0 to 1) of [other] in it, which
     * keeps its hue when [other] is black or white; itself when either can't be read.
     */
    buildMixedWith(other: SharedCssColorEntity, share: number): SharedCssColorEntity {
        const { rgb } = this;
        const otherRgb = other.rgb;
        return rgb === null || otherRgb === null
            ? this
            : this._buildColor(this._mix(rgb, otherRgb, share), 1);
    }

    /**
     * This colour, darker or lighter by as little as [isClear] asks: the first
     * it accepts on the way to [end], black or white, or [end] itself.
     */
    findClearTowards(
        end: SharedCssColorEntity,
        isClear: (color: SharedCssColorEntity) => boolean,
    ): SharedCssColorEntity {
        for (let step = 1; step < CLEARING_STEPS; step++) {
            const color = this.buildMixedWith(end, step / CLEARING_STEPS);
            if (isClear(color)) {
                return color;
            }
        }
        return end;
    }

    /** This colour or [other], whichever is darker; this one when they are equally so. */
    findDarkerOf(other: SharedCssColorEntity): SharedCssColorEntity {
        return this._measureLuminance(this.rgb ?? []) <= this._measureLuminance(other.rgb ?? [])
            ? this
            : other;
    }

    /** Black or white, whichever stands out more from this colour. */
    findClearestEnd(): SharedCssColorEntity {
        const [black, white] = [[0, 0, 0], [255, 255, 255]]
            .map((rgb) => this._buildColor(rgb, 1));
        return (this.measureContrastWith(black) ?? 0) > (this.measureContrastWith(white) ?? 0)
            ? black
            : white;
    }

    private _readChannels(value: string): readonly number[] | null {
        const hex = HEX_COLOR.exec(value);
        if (hex !== null) {
            return [...hex.slice(1).map((digits) => parseInt(digits, 16)), 1];
        }
        const match = RGB_COLOR.exec(value);
        return match === null ? null : [...match.slice(1, 4).map(Number), Number(match[4] ?? 1)];
    }

    private _buildColor(rgb: readonly number[], alpha: number): SharedCssColorEntity {
        const channels = rgb.map((channel) => Number(channel.toFixed(2))).join(', ');
        return new SharedCssColorEntity(alpha === 1
            ? `rgb(${channels})`
            : `rgba(${channels}, ${Number(alpha.toFixed(3))})`);
    }

    private _mix(from: readonly number[], to: readonly number[], share: number): number[] {
        return from.map((channel, i) => channel + (to[i] - channel) * share);
    }

    private _buildNegativeRgb(): readonly number[] | null {
        return this.rgb?.map((channel) => 255 - Math.round(channel)) ?? null;
    }

    private _measureContrast(
        one: readonly number[] | null,
        other: readonly number[] | null,
    ): number | null {
        if (one === null || other === null) {
            return null;
        }
        const [oneLuminance, otherLuminance] = [one, other]
            .map((rgb) => this._measureLuminance(rgb));
        return (Math.max(oneLuminance, otherLuminance) + 0.05)
            / (Math.min(oneLuminance, otherLuminance) + 0.05);
    }

    /** The WCAG relative luminance, 0 to 1; 0 for no channels. */
    private _measureLuminance(rgb: readonly number[]): number {
        const [red = 0, green = 0, blue = 0] = this._convertToLinear(rgb);
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    }

    private _convertToLinear(rgb: readonly number[]): number[] {
        return rgb.map((channel) => {
            const level = channel / 255;
            return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
        });
    }

    /** Lightness, green to red and blue to yellow, by Björn Ottosson's matrices. */
    private _convertToOklab(rgb: readonly number[]): number[] {
        const [red, green, blue] = this._convertToLinear(rgb);
        const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
        const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
        const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
        return [
            0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
            1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
            0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
        ];
    }
}
