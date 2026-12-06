/**
 * `reportError {message, source, line, column, stack}`: an error the page
 * could not handle. A field the error does not carry — the [source] file, its
 * [line] and [column], its [stack] — is `null`.
 */
export class FlutterErrorReportDto {
    constructor(
        readonly message: string,
        readonly source: string | null,
        readonly line: number | null,
        readonly column: number | null,
        readonly stack: string | null,
    ) {}
}
