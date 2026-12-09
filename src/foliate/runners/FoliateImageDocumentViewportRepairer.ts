/**
 * Makes a fixed-layout page that is a bare image (a spine item whose
 * media type is `image/jpeg`, `image/png` …) readable by foliate's
 * `FixedLayout`, which sizes a page from the document's `viewport` meta, and
 * only without one from the `img`'s natural size.
 *
 * The browser writes such a document itself, and writes its own `<meta
 * name="viewport" content="width=device-width, …">` into it (Chromium does;
 * WebKit's has not been checked on a device). foliate reads that first, `device-width` is no
 * number, and the page gets no size: it is drawn as a small, cropped strip.
 * An image document has no author's markup, so the meta is the browser's, and
 * leaving it out sends foliate on to the image. It is taken out in the `load`
 * event, which `FixedLayout` dispatches before it reads the page's size.
 */
export class FoliateImageDocumentViewportRepairer {
    /**
     * Takes the browser's `viewport` meta out of [doc] when [doc] is an image;
     * other documents are left alone.
     */
    repair(doc: Document): void {
        if (!doc.contentType.startsWith('image/')) {
            return;
        }
        doc.querySelectorAll('meta[name="viewport"]').forEach((meta) => meta.remove());
    }
}
