/** A promise held back until [release] resolves it. */
export class HeldPromise {
    readonly promise: Promise<void>;

    private _resolve: () => void = () => undefined;

    constructor() {
        this.promise = new Promise<void>((resolve) => { this._resolve = resolve; });
    }

    release(): void {
        this._resolve();
    }
}
