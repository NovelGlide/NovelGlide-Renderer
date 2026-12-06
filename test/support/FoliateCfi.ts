import * as CFI from '@foliate/epubcfi.js';

/** The CFI of section [index] itself, as `view.getCFI(index)` gives it without a range. */
export function buildSectionCfi(index: number): string {
    return CFI.fake.fromIndex(index);
}

/**
 * What `view.getCFI(index, range)` gives for the collapsed position at [offset]
 * in [node], built with foliate's own functions: the reference a block's CFI is
 * compared with, never a hand-written string.
 */
export function buildFoliateCfiAt(base: string, node: Node, offset: number): string {
    const range = node.ownerDocument!.createRange();
    range.setStart(node, offset);
    return CFI.joinIndir(base, CFI.fromRange(range));
}
