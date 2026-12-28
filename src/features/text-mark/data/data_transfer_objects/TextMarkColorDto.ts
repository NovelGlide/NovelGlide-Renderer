import * as z from 'zod/mini';

const SCHEMA = z.string().check(z.minLength(1));

/**
 * `setPageColor "<CSS colour>"`, the page colour Flutter paints behind the
 * transparent WebView, and `setMarkOutlineColor "<CSS colour>"`, the colour of
 * a mark drawn as an outline. The payload is the bare colour string, not an
 * object.
 */
export class TextMarkColorDto {
    constructor(readonly color: string) {}

    /** The colour [data] holds; null when it is no non-empty string. */
    static parse(data: unknown): TextMarkColorDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new TextMarkColorDto(result.data) : null;
    }
}
