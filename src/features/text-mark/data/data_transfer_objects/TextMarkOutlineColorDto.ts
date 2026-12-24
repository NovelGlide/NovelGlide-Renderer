import * as z from 'zod/mini';

const OUTLINE_COLOR_SCHEMA = z.string().check(z.minLength(1));

/**
 * `setMarkOutlineColor "<CSS colour>"`: the colour of a mark drawn as an
 * outline. The payload is the bare colour string, not an object.
 */
export class TextMarkOutlineColorDto {
    constructor(readonly color: string) {}

    /** The outline colour [data] holds; null when it is no non-empty string. */
    static parse(data: unknown): TextMarkOutlineColorDto | null {
        const result = OUTLINE_COLOR_SCHEMA.safeParse(data);
        return result.success ? new TextMarkOutlineColorDto(result.data) : null;
    }
}
