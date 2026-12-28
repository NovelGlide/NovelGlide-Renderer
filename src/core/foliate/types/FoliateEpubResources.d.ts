import type { FoliateEpubSpineItem } from './FoliateEpubSpineItem';

/** The package document's manifest and spine, as `EPUB` finds an item in them. */
export interface FoliateEpubResources {
    spine: FoliateEpubSpineItem[];
    getItemByID(id: string): import('@foliate/epub.js').EpubManifestItem | undefined;
    getItemByHref(href: string): import('@foliate/epub.js').EpubManifestItem | undefined;
}
