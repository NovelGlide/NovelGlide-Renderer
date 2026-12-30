/** A section laid out off-screen could not be reached, so its slot shows a blank page. */
export class FoliateSectionUnreachableError extends Error {
    constructor() {
        super('The section could not be reached');
        this.name = 'FoliateSectionUnreachableError';
    }
}
