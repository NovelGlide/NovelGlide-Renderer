import type { FoliateHrefTarget } from './FoliateHrefTarget';

/** All `FootnoteHandler` asks of a book until it has the note's place. */
export interface FoliateHrefResolver {
    resolveHref(href: string): Promise<FoliateHrefTarget | null>;
}
