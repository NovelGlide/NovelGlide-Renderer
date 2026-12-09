/**
 * What foliate's footnotes.js `before-render` event carries: the temporary [view] about to
 * render a note.
 */
export interface FoliateFootnoteBeforeRenderDetail {
    view: import('@foliate/view.js').View;
}
