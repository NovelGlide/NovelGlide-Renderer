/**
 * The character a tap fell on: offset [offset] (UTF-16 units) of text node
 * [node], whose text is [text].
 */
export class LookupTextPointEntity {
    constructor(
        readonly node: Text,
        readonly offset: number,
        readonly text: string,
    ) {}
}
