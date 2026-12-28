import * as z from 'zod/mini';

const SCHEMA = z.number();

/**
 * `setFontSize <number>`: the font size in CSS pixels. The payload is the bare
 * number, not an object.
 */
export class TextStyleFontSizeDto {
    constructor(readonly fontSize: number) {}

    /** The size [data] holds; null when it is no finite number. */
    static parse(data: unknown): TextStyleFontSizeDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new TextStyleFontSizeDto(result.data) : null;
    }
}
