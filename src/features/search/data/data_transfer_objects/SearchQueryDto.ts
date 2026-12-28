import * as z from 'zod/mini';

const SCHEMA = z.string();

/**
 * `searchInWholeBook "<query>"`: the text to look for, empty or not. The
 * payload is the bare string, not an object.
 */
export class SearchQueryDto {
    constructor(readonly query: string) {}

    /** The query [data] holds; null when it is no string. */
    static parse(data: unknown): SearchQueryDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new SearchQueryDto(result.data) : null;
    }
}
