/**
 * jsdom ships no `ResizeObserver`, while the reader observes the container
 * and each chapter it puts in view. These fakes stand in for it: a test
 * reports a size only to the observers still watching that document, as a
 * browser does once that document's layout changed.
 */

/** The size an element is laid out at, in CSS pixels. */
export class FakeLaidOutSize implements ResizeObserverSize {
    constructor(readonly inlineSize: number, readonly blockSize: number) {}
}

/** A box of [size] at the origin, as a `ResizeObserverEntry` reports it. */
export class FakeLaidOutRect implements DOMRectReadOnly {
    readonly x = 0;
    readonly y = 0;
    readonly top = 0;
    readonly left = 0;
    readonly width: number;
    readonly height: number;
    readonly right: number;
    readonly bottom: number;

    constructor(size: FakeLaidOutSize) {
        this.width = size.inlineSize;
        this.height = size.blockSize;
        this.right = size.inlineSize;
        this.bottom = size.blockSize;
    }

    toJSON(): FakeLaidOutRect {
        return this;
    }
}

/** What a `ResizeObserver` reports for [target] laid out at [size]. */
export class FakeResizeObserverEntry implements ResizeObserverEntry {
    readonly contentRect: DOMRectReadOnly;
    readonly borderBoxSize: ReadonlyArray<ResizeObserverSize>;
    readonly contentBoxSize: ReadonlyArray<ResizeObserverSize>;
    readonly devicePixelContentBoxSize: ReadonlyArray<ResizeObserverSize>;

    constructor(readonly target: Element, size: FakeLaidOutSize) {
        this.contentRect = new FakeLaidOutRect(size);
        this.borderBoxSize = [size];
        this.contentBoxSize = [size];
        this.devicePixelContentBoxSize = [size];
    }
}

/**
 * A `ResizeObserver` that keeps what it watches and reports only when the test
 * says so. As in a browser, a target's size is left out when it is the one
 * reported last, or 0 by 0 before the first report.
 */
export class FakeResizeObserver implements ResizeObserver {
    private readonly _targets = new Map<Element, FakeLaidOutSize>();
    private _disconnectCount = 0;

    constructor(private readonly _callback: ResizeObserverCallback, registry: FakeResizeObserver[]) {
        registry.push(this);
    }

    observe(target: Element): void {
        this._targets.set(target, new FakeLaidOutSize(0, 0));
    }

    unobserve(target: Element): void {
        this._targets.delete(target);
    }

    disconnect(): void {
        this._disconnectCount += 1;
        this._targets.clear();
    }

    /** How many times the page has let this observer go. */
    get disconnectCount(): number {
        return this._disconnectCount;
    }

    /** Reports [size] for every node of [doc] it watches that has changed to it. */
    reportSizeIn(doc: Document, size: FakeLaidOutSize): void {
        const targets = [...this._targets]
            .filter(([target, last]) => target.ownerDocument === doc
                && (last.inlineSize !== size.inlineSize || last.blockSize !== size.blockSize))
            .map(([target]) => target);
        targets.forEach((target) => this._targets.set(target, size));
        const entries = targets.map((target) => new FakeResizeObserverEntry(target, size));
        if (entries.length > 0) {
            this._callback(entries, this);
        }
    }
}

/**
 * Puts [FakeResizeObserver] in place of the global `ResizeObserver` and keeps
 * every one created, so a test can report a layout change to them all.
 */
export class FakeResizeObserverRegistry {
    readonly observers: FakeResizeObserver[] = [];
    /** The global `ResizeObserver` [install] replaced; null when there was none. */
    private _original: typeof ResizeObserver | null = null;

    install(): void {
        const original: typeof ResizeObserver | undefined = Reflect.get(globalThis, 'ResizeObserver');
        this._original = original ?? null;
        const observers = this.observers;
        Object.defineProperty(globalThis, 'ResizeObserver', {
            configurable: true,
            writable: true,
            value: class extends FakeResizeObserver {
                constructor(callback: ResizeObserverCallback) {
                    super(callback, observers);
                }
            },
        });
    }

    uninstall(): void {
        if (this._original === null) {
            Reflect.deleteProperty(globalThis, 'ResizeObserver');
        } else {
            Object.defineProperty(globalThis, 'ResizeObserver', {
                configurable: true,
                writable: true,
                value: this._original,
            });
        }
        this.observers.length = 0;
    }

    /** Lets go of the observers made so far, so a test counts only the ones made from now on. */
    forgetObservers(): void {
        this.observers.length = 0;
    }

    /** Every observer watching a node of [doc] hears that it is laid out at [size] now. */
    reportSizeIn(doc: Document, size: FakeLaidOutSize): void {
        this.observers.forEach((observer) => observer.reportSizeIn(doc, size));
    }
}
