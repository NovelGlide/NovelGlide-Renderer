import * as z from 'zod/mini';

const SCHEMA = z.number();

/**
 * `setPageNumberFontSize <number>`: the size of the page numbers in CSS pixels.
 * The payload is the bare number, not an object.
 */
export class PageNumberFontSizeDto {
    constructor(readonly fontSize: number) {}

    /** The size [data] holds; null when it is no finite number. */
    static parse(data: unknown): PageNumberFontSizeDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new PageNumberFontSizeDto(result.data) : null;
    }
}
