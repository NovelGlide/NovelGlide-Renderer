/** Hears that the section in view changed its writing direction. */
export interface FoliateWritingModeListener {
    /** The section in view changed its writing direction. */
    onWritingModeChanged(isVerticalRl: boolean): void;
}
