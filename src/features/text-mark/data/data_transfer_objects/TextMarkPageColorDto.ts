import * as z from 'zod/mini';

const PAGE_COLOR_SCHEMA = z.string().check(z.minLength(1));

/**
 * `setPageColor "<CSS colour>"`: the page colour Flutter paints behind the
 * transparent WebView. The payload is the bare colour string, not an object.
 */
export class TextMarkPageColorDto {
    constructor(readonly color: string) {}

    /** The page colour [data] holds; null when it is no non-empty string. */
    static parse(data: unknown): TextMarkPageColorDto | null {
        const result = PAGE_COLOR_SCHEMA.safeParse(data);
        return result.success ? new TextMarkPageColorDto(result.data) : null;
    }
}
