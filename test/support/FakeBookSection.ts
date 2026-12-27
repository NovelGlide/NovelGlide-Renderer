/**
 * A spine section of a stand-in book: its id, `'no'` as [linear] when it is
 * out of the reading order, and how its document parses, when a test needs it.
 */
export class FakeBookSection {
    constructor(
        readonly id: string,
        readonly linear?: string,
        readonly createDocument?: () => Promise<Document>,
    ) {}
}
