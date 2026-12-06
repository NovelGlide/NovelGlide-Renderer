import type { FoliateSection } from './FoliateSection';

/** An EPUB section: every one parses its document with `createDocument`. */
export interface FoliateEpubSection extends FoliateSection {
    createDocument(): Promise<Document>;
}
