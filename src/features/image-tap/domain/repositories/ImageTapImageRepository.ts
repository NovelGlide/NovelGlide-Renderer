import type { ImageTapPointerListener } from './ImageTapPointerListener';

/** The pictures a section document shows: the pointers on them, and their bytes. */
export interface ImageTapImageRepository {
    /**
     * Tells [listener] of the pointers on every `<img>` and SVG `<image>` of
     * [doc]: `pointerup`, not `click`, which WKWebView withholds on a
     * non-interactive element (gotcha #18).
     */
    listenImagePointers(doc: Document, listener: ImageTapPointerListener): void;

    /**
     * The picture at [src] as a `data:` URL of its original bytes; null when
     * they cannot be read (a `blob:` URL foliate did not register, a failed
     * fetch).
     */
    readDataUrlAsync(src: string): Promise<string | null>;
}
