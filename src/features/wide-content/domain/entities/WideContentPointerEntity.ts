/**
 * A pointer event on a piece of wide content: which pointer, whether it is the
 * primary one (the first finger), where in the frame's client pixels and when,
 * in ms.
 */
export class WideContentPointerEntity {
    constructor(
        readonly pointerId: number,
        readonly isPrimary: boolean,
        readonly x: number,
        readonly y: number,
        readonly time: number,
    ) {}
}
