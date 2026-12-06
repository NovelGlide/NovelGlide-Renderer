/**
 * Every `unhandledrejection` reason and every error a listener throws, from
 * the moment it starts listening until [stop], as far as jsdom reports it to
 * `window`: an error from a listener is caught only when the target's document
 * has a window (an element in `document`, `document`, `window`). A plain
 * `EventTarget`, or an element in a window-less document (`createHTMLDocument`),
 * loses it, so it never reaches `window`.
 */
export class UncaughtErrors {
    readonly errors: unknown[] = [];

    private readonly _handleRejection = (reason: unknown): void => {
        this.errors.push(reason);
    };

    private readonly _handleError = (event: ErrorEvent): void => {
        this.errors.push(event.error);
    };

    constructor() {
        process.on('unhandledRejection', this._handleRejection);
        window.addEventListener('error', this._handleError);
    }

    stop(): void {
        process.off('unhandledRejection', this._handleRejection);
        window.removeEventListener('error', this._handleError);
    }
}
