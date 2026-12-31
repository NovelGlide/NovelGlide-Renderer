/**
 * `layoutSettled {viewportWidth, viewportHeight}`: the page is laid out again,
 * for a window of that size in CSS pixels.
 */
export class ReadingPositionLayoutSettledDto {
    constructor(
        readonly viewportWidth: number,
        readonly viewportHeight: number,
    ) {}
}
