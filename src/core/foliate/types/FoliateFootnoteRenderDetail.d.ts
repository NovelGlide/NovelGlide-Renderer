/**
 * What foliate's footnotes.js `render` event carries: the [href] of the note it
 * rendered and the temporary [view] it rendered it in.
 */
export interface FoliateFootnoteRenderDetail {
    href: string;
    view: import('@foliate/view.js').View;
}
