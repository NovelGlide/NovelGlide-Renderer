import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';
import { HighlightDto } from './HighlightDto';

/** `loadHighlights {highlights}`: every highlight of the book, replacing those held. */
export class HighlightListDto {
    constructor(readonly highlights: readonly HighlightDto[]) {}

    /**
     * The list [data] holds; null when it is no object, has no `highlights`
     * array, or one entry of it is no {@link HighlightDto}: the list is read
     * whole or not at all.
     */
    static parse(data: unknown): HighlightListDto | null {
        const items = new FlutterPayloadDto(data).readListAt('highlights');
        if (items === null) {
            return null;
        }
        const highlights = items.map((item) => HighlightDto.parse(item));
        return highlights.every((highlight) => highlight !== null)
            ? new HighlightListDto(highlights)
            : null;
    }
}
