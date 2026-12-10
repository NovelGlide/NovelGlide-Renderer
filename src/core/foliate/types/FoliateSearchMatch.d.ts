/** One match of a search in a document: its [range] and the [excerpt] around it. */
export interface FoliateSearchMatch {
    range: Range;
    excerpt: import('@foliate/view.js').SearchExcerpt;
}
