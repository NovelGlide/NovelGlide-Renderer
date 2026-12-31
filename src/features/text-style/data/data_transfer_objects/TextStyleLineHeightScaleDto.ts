import * as z from 'zod/mini';

const SCHEMA = z.number();

/**
 * `setLineHeightScale <number>`: the line height, a multiple of the book's
 * own. The payload is the bare number, not an object.
 */
export class TextStyleLineHeightScaleDto {
    constructor(readonly lineHeightScale: number) {}

    /** The line height [data] holds; null when it is no finite number. */
    static parse(data: unknown): TextStyleLineHeightScaleDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new TextStyleLineHeightScaleDto(result.data) : null;
    }
}
