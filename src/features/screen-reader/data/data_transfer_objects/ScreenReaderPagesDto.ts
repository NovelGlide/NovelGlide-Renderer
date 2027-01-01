import type { ScreenReaderPageDto } from './ScreenReaderPageDto';

/** `screenReaderPages {pages}`: the page in view and the ones beside it, in reading order. */
export class ScreenReaderPagesDto {
    constructor(readonly pages: readonly ScreenReaderPageDto[]) {}
}
