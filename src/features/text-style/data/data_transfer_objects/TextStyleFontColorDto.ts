import * as z from 'zod/mini';

const SCHEMA = z.string().check(z.minLength(1));

/**
 * `setFontColor "<CSS colour>"`: the text colour the reader chose. The payload
 * is the bare colour string, not an object.
 */
export class TextStyleFontColorDto {
    constructor(readonly color: string) {}

    /** The colour [data] holds; null when it is no non-empty string. */
    static parse(data: unknown): TextStyleFontColorDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new TextStyleFontColorDto(result.data) : null;
    }
}
