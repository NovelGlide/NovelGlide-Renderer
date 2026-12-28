import * as z from 'zod/mini';

const SCHEMA = z.string();

/**
 * `setCurrentSearchResult "<CFI>"`: the match the reader picked, by its [cfi].
 * The payload is the bare string, not an object.
 */
export class SearchCurrentResultDto {
    constructor(readonly cfi: string) {}

    /** The match [data] holds; null when it is no string. */
    static parse(data: unknown): SearchCurrentResultDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new SearchCurrentResultDto(result.data) : null;
    }
}
