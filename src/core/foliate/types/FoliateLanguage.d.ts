/** The language foliate worked out for the opened book. */
export interface FoliateLanguage {
    canonical?: string;
    locale?: Intl.Locale;
    isCJK?: boolean;
    direction?: string;
}
