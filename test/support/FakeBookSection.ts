/** A spine section of a stand-in book: its id, and `'no'` as [linear] when it is out of the reading order. */
export class FakeBookSection {
    constructor(readonly id: string, readonly linear?: string) {}
}
