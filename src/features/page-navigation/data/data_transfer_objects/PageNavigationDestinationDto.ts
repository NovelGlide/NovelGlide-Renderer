import * as z from 'zod/mini';

const SCHEMA = z.string();

/**
 * `goto "<destination>"`: where to go, a CFI, a fraction or an href. The
 * payload is the bare string, not an object. An empty one is read as it is:
 * going there fails as going to any place the book lacks does.
 */
export class PageNavigationDestinationDto {
    constructor(readonly destination: string) {}

    /** The destination [data] holds; null when it is no string. */
    static parse(data: unknown): PageNavigationDestinationDto | null {
        const result = SCHEMA.safeParse(data);
        return result.success ? new PageNavigationDestinationDto(result.data) : null;
    }
}
