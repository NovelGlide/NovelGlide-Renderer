declare module '@foliate/search.js' {
    export function searchMatcher(
        textWalker: unknown,
        opts: import('./FoliateSearchMatcherOptions').FoliateSearchMatcherOptions,
    ): (doc: Document, query: string) => Generator<import('./FoliateSearchMatch').FoliateSearchMatch>;
}
