/**
 * A pointer event on a picture: which pointer, whether it is the primary one
 * (the first finger), where in the frame's client pixels and when, in ms.
 */
export class ImageTapPointerEntity {
    constructor(
        readonly pointerId: number,
        readonly isPrimary: boolean,
        readonly x: number,
        readonly y: number,
        readonly time: number,
    ) {}
}
