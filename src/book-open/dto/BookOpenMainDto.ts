import { FlutterPayloadReader } from '../../flutter/runners/FlutterPayloadReader';

/**
 * `main {destination}`: Dart asks the book to be opened at [destination], a
 * position or a bookmark; `null` for none, the book's start. Dart sends
 * `{"destination": null}` for a book with no saved position.
 */
export class BookOpenMainDto {
    constructor(readonly destination: string | null) {}

    /** The request [data] holds: a destination that is no string reads as none. */
    static parse(data: unknown): BookOpenMainDto {
        return new BookOpenMainDto(new FlutterPayloadReader(data).readStringAt('destination'));
    }
}
