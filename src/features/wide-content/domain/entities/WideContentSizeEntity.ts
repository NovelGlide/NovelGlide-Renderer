/**
 * How long a piece of content is along its own lines ([length]), and how much
 * of the page there is for it from where it starts ([available]), in px.
 */
export class WideContentSizeEntity {
    constructor(
        readonly length: number,
        readonly available: number,
    ) {}
}
