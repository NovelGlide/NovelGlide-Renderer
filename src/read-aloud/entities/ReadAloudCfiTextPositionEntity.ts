/**
 * Where a text node sits in a CFI: its chunk's [path], and how much of the
 * chunk comes before it.
 */
export class ReadAloudCfiTextPositionEntity {
    constructor(
        readonly path: string,
        readonly chunkOffset: number,
    ) {}
}
