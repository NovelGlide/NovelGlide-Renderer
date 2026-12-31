/**
 * The pages a read-aloud mark is on: [pages] of the section at [sectionCfi],
 * counted from 1 as `setState` counts the page in view.
 */
export class ReadAloudMarkedPagesEntity {
    constructor(
        readonly sectionCfi: string,
        readonly pages: readonly number[],
    ) {}
}
