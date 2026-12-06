/** The package document's manifest, as `EPUB` finds an item by href. */
export interface FoliateEpubResources {
    getItemByHref(href: string): import('@foliate/epub.js').EpubManifestItem | undefined;
}
