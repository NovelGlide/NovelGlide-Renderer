import * as z from 'zod/mini';

const SCHEMA = z.boolean();

/**
 * `setJustified <boolean>`: whether text is justified. The payload is the bare
 * boolean, not an object.
 */
export class TextStyleJustifiedDto {
    constructor(readonly isJustified: boolean) {}

    /** The switch [data] holds; null when it is no boolean. */
    static parse(data: unknown): TextStyleJustifiedDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new TextStyleJustifiedDto(result.data) : null;
    }
}
