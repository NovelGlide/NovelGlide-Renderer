/** A reading table a Finder loads could not be fetched or built. */
export class ReadingAidTableLoadException extends Error {
    constructor(table: string) {
        super(`The reading table ${table} could not be loaded`);
        this.name = 'ReadingAidTableLoadException';
    }
}
