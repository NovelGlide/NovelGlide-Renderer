import * as z from 'zod/mini';

import { WideContentOpenLabelsEntity } from '../../domain/entities/WideContentOpenLabelsEntity';

const SCHEMA = z.object({
    formula: z.string().check(z.minLength(1)),
    table: z.string().check(z.minLength(1)),
});

/**
 * `setWideContentOpenLabels {formula, table}`: what a screen reader calls the badge that
 * opens each kind of content.
 */
export class WideContentOpenLabelsDto {
    constructor(
        readonly formula: string,
        readonly table: string,
    ) {}

    /** The labels [data] holds; null when one is missing or empty. */
    static parse(data: unknown): WideContentOpenLabelsDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success
            ? new WideContentOpenLabelsDto(result.data.formula, result.data.table)
            : null;
    }

    toEntity(): WideContentOpenLabelsEntity {
        return new WideContentOpenLabelsEntity(this.formula, this.table);
    }
}
