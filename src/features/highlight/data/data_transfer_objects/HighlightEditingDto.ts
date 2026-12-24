import * as z from 'zod/mini';

const IS_EDITING_SCHEMA = z.boolean();

/**
 * `setHighlightEditing <boolean>`: whether a tap picks a highlight. The
 * payload is the bare boolean, not an object.
 */
export class HighlightEditingDto {
    constructor(readonly isEditing: boolean) {}

    /** The switch [data] holds; null when it is no boolean. */
    static parse(data: unknown): HighlightEditingDto | null {
        const result = IS_EDITING_SCHEMA.safeParse(data);
        return result.success ? new HighlightEditingDto(result.data) : null;
    }
}
