/** How far a reading's ink reaches past its advance at its [start] and at its [end], in CSS px. */
export class ReadingAidInkOverhangEntity {
    constructor(
        readonly start: number,
        readonly end: number,
    ) {}
}
