/**
 * Elements a tap acts on by itself, so it is never a lookup nor a
 * pick of a highlight. A link:
 * foliate's `#handleLinks` (view.js) takes the click on the closest
 * `a[href]`, its own selector, and opens a footnote or follows the link. A
 * details' summary folds or unfolds it, a label works its control, and a
 * button, form field or media player with controls takes the tap as the
 * browser's own (HTML's interactive content). The open body of a details is
 * text like any other.
 */
export const SHARED_TAPPED_CONTROL_SELECTOR = [
    'a[href]',
    'details > summary',
    'button',
    'label',
    'input',
    'select',
    'textarea',
    'audio[controls]',
    'video[controls]',
].join(', ');
