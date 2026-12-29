import * as z from 'zod/mini';

const SCHEMA = z.string().check(z.minLength(1));

/**
 * `setFormulaErrorText "<text>"`: what stands where a formula can't be drawn.
 * The payload is the bare text, not an object.
 */
export class FormulaErrorTextDto {
    constructor(readonly text: string) {}

    /** The text [data] holds; null when it is no non-empty string. */
    static parse(data: unknown): FormulaErrorTextDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new FormulaErrorTextDto(result.data) : null;
    }
}
