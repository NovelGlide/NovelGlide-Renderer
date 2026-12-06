/**
 * One section document a foliate view holds, as its paginator's
 * `getContents()` lists it: [overlayer] is absent until foliate creates it for
 * the document.
 */
export interface FoliateLoadedContent {
    index: number;
    doc: Document;
    overlayer?: import('@foliate/overlayer.js').Overlayer;
}
