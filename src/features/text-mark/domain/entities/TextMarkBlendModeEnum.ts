/**
 * How a filled mark is blended with the page under it, by the CSS name. Each keeps
 * the text it is drawn over: the first two pull the page towards the text's
 * colour, the other two away from it. Over a page with nothing painted in the
 * WebView every one of them is the fill's own colour.
 */
export enum TextMarkBlendModeEnum {
    /** Darkens the page under dark text. */
    Multiply = 'multiply',
    /** Lightens the page under light text. */
    Screen = 'screen',
    /** Lightens the page under dark text. */
    ColorDodge = 'color-dodge',
    /** Darkens the page under light text. */
    ColorBurn = 'color-burn',
}
