/** A promise held back until [open] resolves it. */
export class OpenableGate {
    readonly promise: Promise<void>;

    private _resolve: () => void = () => undefined;

    constructor() {
        this.promise = new Promise<void>((resolve) => { this._resolve = resolve; });
    }

    open(): void {
        this._resolve();
    }
}
