/**
 * The caret hit-test methods of a `Document`, as an engine may or may not
 * expose them. `lib.dom.d.ts` declares both as always present, so this does
 * not extend `Document`: a `Document` is assignable to it, and each method
 * is checked before it is called.
 */
export interface LookupCaretDocument {
    caretRangeFromPoint?(x: number, y: number): Range | null;
    caretPositionFromPoint?(x: number, y: number): CaretPosition | null;
}
