import * as z from 'zod/mini';

const SCHEMA = z.string().check(z.minLength(1));

/**
 * `setLookupHighlightColor "<CSS colour>"`: the fill of the looked-up word's
 * highlight. The payload is the bare colour string, not an object.
 */
export class LookupHighlightColorDto {
    constructor(readonly color: string) {}

    /** The colour [data] holds; null when it is no non-empty string. */
    static parse(data: unknown): LookupHighlightColorDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new LookupHighlightColorDto(result.data) : null;
    }
}
