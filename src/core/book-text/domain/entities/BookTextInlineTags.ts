/**
 * Elements that flow inside their parent's line. The block a text node
 * belongs to is decided by tag, not by computed `display`, so a chapter that
 * hides nothing is cut, and its sentences cached by their text, the same
 * whatever the device's styles. A tag added or removed here changes those
 * sentences.
 */
export const BOOK_TEXT_INLINE_TAGS: ReadonlySet<string> = new Set([
    'a', 'abbr', 'b', 'bdi', 'bdo', 'big', 'cite', 'code', 'data', 'del', 'dfn',
    'em', 'font', 'i', 'ins', 'kbd', 'label', 'mark', 'q', 'rb', 's',
    'samp', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'time', 'tt',
    'u', 'var', 'ruby',
]);
