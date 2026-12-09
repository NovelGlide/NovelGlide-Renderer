export class FoliateTextNodeDataSource {
    getBoundingClientRect(textNode: Node): DOMRect {
        const doc = textNode.ownerDocument!;
        const range = doc.createRange();
        range.selectNode(textNode);
        const rect = range.getBoundingClientRect();
        range.detach();
        return rect;
    }
}
