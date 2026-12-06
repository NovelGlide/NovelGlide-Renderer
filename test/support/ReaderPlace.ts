/** The section and the page of it a reader stands at; null where the reader shows none yet. */
export class ReaderPlace {
    constructor(readonly section: number | null, readonly page: number | null) {}
}
