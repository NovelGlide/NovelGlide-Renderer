/** A rectangle in the WebView's own viewport, in CSS pixels. */
export class LookupRectEntity {
    constructor(
        readonly x: number,
        readonly y: number,
        readonly width: number,
        readonly height: number,
    ) {}
}
