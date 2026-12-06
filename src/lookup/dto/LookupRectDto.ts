/**
 * A rectangle in the WebView's top-level viewport, in CSS pixels: its corner
 * [x], [y] and its [width] and [height].
 */
export class LookupRectDto {
    constructor(
        readonly x: number,
        readonly y: number,
        readonly width: number,
        readonly height: number,
    ) {}
}
