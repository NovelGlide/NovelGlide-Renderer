/**
 * Every text node of [doc]: what `BookTextBlockDataSource.collect` is told is
 * shown for a document that is not laid out, so only its markup decides.
 */
export function listEveryTextNodeOf(doc: Document): ReadonlySet<Text> {
    const nodes = new Set<Text>();
    const walker = doc.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        // SHOW_TEXT hands the walker text nodes only.
        nodes.add(node as Text);
    }
    return nodes;
}
