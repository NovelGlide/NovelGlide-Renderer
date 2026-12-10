/** Where and when a pointer went down on an image: client pixels, and the event's time in ms. */
export class ImageTapOriginEntity {
    constructor(
        readonly x: number,
        readonly y: number,
        readonly time: number,
    ) {}
}
