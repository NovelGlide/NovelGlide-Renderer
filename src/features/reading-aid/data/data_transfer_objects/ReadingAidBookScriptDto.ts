import type { ReadingAidBookScriptEnum } from '../../domain/entities/ReadingAidBookScriptEnum';

/**
 * `setBookScript {script}`: the script the book is written in, a
 * classification only, never book text.
 */
export class ReadingAidBookScriptDto {
    constructor(readonly script: ReadingAidBookScriptEnum) {}
}
