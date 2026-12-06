/** Hears that a navigation of the view in viewport painted. */
export interface FoliatePaintConfirmedListener {
    /** A navigation of the view in viewport painted; [cfi] is where it landed. */
    onPaintConfirmed(cfi: string): void;
}
