/**
 * `infoLog {message}` and `warningLog {message}`: one line the page logged, its
 * arguments joined into [message].
 */
export class FlutterLogDto {
    constructor(readonly message: string) {}
}
