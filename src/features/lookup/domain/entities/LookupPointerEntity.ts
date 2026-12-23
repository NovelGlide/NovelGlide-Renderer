/**
 * Where a pointer went down on a section document, in its frame's client
 * pixels, and when: [time] is the event's own timestamp in milliseconds.
 */
export class LookupPointerEntity {
    constructor(
        readonly x: number,
        readonly y: number,
        readonly time: number,
    ) {}
}
