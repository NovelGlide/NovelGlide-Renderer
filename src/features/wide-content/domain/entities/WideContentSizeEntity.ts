/**
 * How long a piece of content is along its own lines ([length]), how much of the
 * page there is for it from where it starts ([available]), and how long a whole
 * line of the page is ([lineLength]), in px.
 */
export class WideContentSizeEntity {
    constructor(
        readonly length: number,
        readonly available: number,
        readonly lineLength: number,
    ) {}
}
