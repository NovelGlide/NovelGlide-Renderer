/** `language` is what the package document lists: one code, or several. */
export interface FoliateMetadata {
    title?: string;
    language?: string | string[];
    [key: string]: unknown;
}
