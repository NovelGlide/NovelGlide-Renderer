/** Hears that a re-layout settled. */
export interface FoliateLayoutSettledListener {
    /** A re-layout settled; resolves once the listener is done. */
    onLayoutSettledAsync(): Promise<void>;
}
