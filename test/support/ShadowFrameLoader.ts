import { FakeFontFaceSet } from './FakeFontFaceSet';

/** A frame given a `src`, waiting for the page it loads. */
class PendingFrame {
    constructor(readonly frame: HTMLIFrameElement, readonly doc: Document) {}
}

/**
 * Loads the frames foliate puts in its shadow roots, which jsdom never loads:
 * a frame given a `src` gets a blank page with a window (so its computed style
 * can be read) and fonts that are ready when the test says, then its `load`.
 * The load comes at once, or, while [hold] is set, when [release] is called.
 */
export class ShadowFrameLoader {
    /** Whether a frame given a `src` waits for [release] to load. */
    hold = false;

    private readonly _pending: PendingFrame[] = [];
    private readonly _hosts: HTMLIFrameElement[] = [];
    private _fontsReady: Promise<void> = Promise.resolve();
    private _native: PropertyDescriptor | null = null;

    /** Starts loading frames; [uninstall] puts jsdom's own `src` back. */
    install(): void {
        const native = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src')!;
        this._native = native;
        const loader = this;
        Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
            configurable: true,
            get(this: HTMLIFrameElement): string {
                return native.get!.call(this) as string;
            },
            set(this: HTMLIFrameElement, value: string): void {
                native.set!.call(this, value);
                loader._givePage(this);
            },
        });
    }

    uninstall(): void {
        if (this._native !== null) {
            Object.defineProperty(HTMLIFrameElement.prototype, 'src', this._native);
        }
        this._hosts.forEach((host) => host.remove());
        this._hosts.length = 0;
        this._pending.length = 0;
        this.hold = false;
    }

    /** Has the pages loaded from now on report their fonts ready when [ready] settles. */
    setFontsReady(ready: Promise<void>): void {
        this._fontsReady = ready;
    }

    /** Loads every frame held so far. */
    release(): void {
        for (const { frame, doc } of this._pending.splice(0)) {
            this._load(frame, doc);
        }
    }

    private _givePage(frame: HTMLIFrameElement): void {
        // A frame in the document gets a page with a window from jsdom.
        const host = document.createElement('iframe');
        host.style.display = 'none';
        document.body.append(host);
        this._hosts.push(host);
        const doc = host.contentDocument!;
        Object.defineProperty(doc, 'fonts', { configurable: true, value: new FakeFontFaceSet(this._fontsReady) });
        if (this.hold) {
            this._pending.push(new PendingFrame(frame, doc));
            return;
        }
        queueMicrotask(() => this._load(frame, doc));
    }

    private _load(frame: HTMLIFrameElement, doc: Document): void {
        Object.defineProperty(frame, 'contentDocument', { configurable: true, value: doc });
        frame.dispatchEvent(new Event('load'));
    }
}
