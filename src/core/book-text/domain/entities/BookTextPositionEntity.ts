/** Where one character of a block's read text sits in the DOM. */
export class BookTextPositionEntity {
    constructor(
        readonly node: Text,
        readonly offset: number,
    ) {}
}
