/** A promise, and the call that resolves it. */
export class SharedSignalEntity {
    readonly promise: Promise<void>;

    // Set by the promise executor, which runs before the constructor returns.
    private _settle!: () => void;

    constructor() {
        this.promise = new Promise<void>((settle) => { this._settle = settle; });
    }

    /** Resolves {@link promise}; a second call does nothing. */
    resolve(): void {
        this._settle();
    }
}
