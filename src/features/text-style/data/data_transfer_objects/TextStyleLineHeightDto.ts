import * as z from 'zod/mini';

const SCHEMA = z.number();

/**
 * `setLineHeight <number>`: the line height, a multiple of the font size. The
 * payload is the bare number, not an object.
 */
export class TextStyleLineHeightDto {
    constructor(readonly lineHeight: number) {}

    /** The line height [data] holds; null when it is no finite number. */
    static parse(data: unknown): TextStyleLineHeightDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new TextStyleLineHeightDto(result.data) : null;
    }
}
