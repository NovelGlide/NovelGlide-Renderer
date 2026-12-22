/**
 * A regroup of a fixed-layout book's pages failed: the page in view could not
 * be opened again with the new grouping.
 */
export class FoliateRegroupError extends Error {
    constructor() {
        super('The page in view could not be opened again');
        this.name = 'FoliateRegroupError';
    }
}
