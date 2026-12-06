/**
 * One section document a foliate view holds, as its `renderer.getContents()`
 * lists it; [overlayer] is absent until foliate creates it for the document.
 */
export class FakeLoadedContent<TOverlayer = unknown> {
    constructor(
        readonly doc: Document,
        readonly index: number = 0,
        public overlayer?: TOverlayer,
    ) {}
}
