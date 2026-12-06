/** Hears that a re-layout settled. */
export interface FoliateLayoutSettledListener {
    /** A re-layout settled and one paint was waited for; resolves once the listener is done. */
    onLayoutSettledAsync(): Promise<void>;
}
