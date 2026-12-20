/**
 * `reportError {message, source, line, column, stack, name}`: an error the
 * page could not handle. A field the error does not carry — the [source] file,
 * its [line] and [column], its [stack] — is `null`. [name] is the class name
 * of the `Error` behind the report (`TypeError`), `null` when there is none:
 * the one part of a report the host may send off the device, since the
 * message can quote the book.
 */
export class FlutterErrorReportDto {
    constructor(
        readonly message: string,
        readonly source: string | null,
        readonly line: number | null,
        readonly column: number | null,
        readonly stack: string | null,
        readonly name: string | null,
    ) {}
}
