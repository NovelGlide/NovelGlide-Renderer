/**
 * The shell's `blob:` URL CSP-workaround surface — the single home for every fix
 * that exists because the strict CSP `connect-src 'self'` (gotcha #15) blocks
 * `fetch(blob:)` on EVERY engine, while foliate-js serves every EPUB resource
 * (section HTML, images) as a `blob:` URL.
 *
 * - `install()` wraps `URL.createObjectURL` / `revokeObjectURL` so every minted
 *   `blob:` URL maps back to its source `Blob`, so the bytes can be read from the
 *   `Blob` directly (`get`) instead of re-fetched.
 * - `installIframeSrcdocPolyfill()` is the WebKit blob:-iframe → `srcdoc` fix
 *   (gotcha #17): on iOS WKWebView a `blob:` URL assigned to an iframe `src` loads
 *   as an EMPTY document, so foliate's section iframes never paginate. Reading the
 *   blob's text from the registry and assigning it to `srcdoc` yields an identical
 *   section DOM (every CFI unchanged).
 *
 * The tap-to-open-image capture (gotcha #18) consumes `get()` from
 * `ImageTapService`. `install()` must run at shell startup, before foliate mints
 * any resource blob URL.
 */
export class FoliateBlobDataSource {
    private readonly _registry: Map<string, Blob> = new Map<string, Blob>();
    private _isInstalled: boolean = false;

    /**
     * Wrap `URL.createObjectURL` / `revokeObjectURL` so every `blob:` URL maps
     * back to its source `Blob`.
     */
    install(): void {
        // Idempotence guard: the override is global — installing twice would
        // double-wrap createObjectURL.
        if (this._isInstalled) {
            return;
        }
        this._isInstalled = true;

        // Capture each minted blob: URL's source Blob.
        const create: (object: Blob | MediaSource) => string = URL.createObjectURL.bind(URL);
        URL.createObjectURL = (object: Blob | MediaSource): string => {
            const url: string = create(object);
            if (object instanceof Blob) {
                this._registry.set(url, object);
            }
            return url;
        };

        // Drop the mapping when the URL is revoked.
        const revoke: (url: string) => void = URL.revokeObjectURL.bind(URL);
        URL.revokeObjectURL = (url: string): void => {
            this._registry.delete(url);
            revoke(url);
        };
    }

    /** The `Blob` behind a `blob:` URL, or `undefined` if not (or no longer) registered. */
    get(url: string): Blob | undefined {
        return this._registry.get(url);
    }

    /**
     * blob:-iframe → `srcdoc` polyfill for WebKit ONLY (keeps the foliate-js
     * submodule un-forked). On iOS WKWebView a `blob:` URL assigned to an iframe
     * `src` loads as an EMPTY document — no `load` event, no CSP violation, body
     * stays `<body></body>`. Only iframe *navigation* is affected; blob:
     * subresources (img/css) still work. foliate-js loads every EPUB section via a
     * blob: iframe (`paginator.js` `#iframe.src = src`), so the section comes up
     * empty → no pagination → the reader hangs at the host's loading overlay forever.
     * Fix: when an iframe src is set to a blob: URL, load the blob's text through
     * `srcdoc` instead (the section DOM — and thus every CFI — is identical either
     * way). The blob is read straight from the `Blob` via the registry, NOT
     * `fetch(blobURL)`: the strict CSP `connect-src 'self'` (gotcha #15) blocks
     * fetching a blob: URL, and reading the `Blob` also avoids any revoke race.
     * Applies to WebKit only, so Chromium (Android WebView), where blob: iframes work, keeps
     * the cheaper blob: path. See CLAUDE.md gotcha #17.
     */
    installIframeSrcdocPolyfill(): void {
        // WebKit-only: Chromium loads blob: iframes fine and keeps the blob: path.
        const isWebKit: boolean = /AppleWebKit/.test(navigator.userAgent)
            && !/Chrome|Chromium|CriOS/.test(navigator.userAgent);
        if (!isWebKit) {
            return;
        }

        // No usable native iframe `src` accessor (never on a real WKWebView) —
        // nothing to wrap, so leave the native behaviour untouched.
        const native: PropertyDescriptor | undefined = Object.getOwnPropertyDescriptor(
            HTMLIFrameElement.prototype, 'src',
        );
        if (native?.get === undefined || native.set === undefined) {
            return;
        }
        const readNativeSrc = native.get as () => string;
        const writeNativeSrc = native.set as (value: string) => void;

        const getBlob: (url: string) => Blob | undefined = this.get.bind(this);
        const setSrcdocAsync = this._setSrcdocAsync.bind(this);
        Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
            configurable: true,
            enumerable: native.enumerable,
            get(this: HTMLIFrameElement): string {
                return readNativeSrc.call(this);
            },
            set(this: HTMLIFrameElement, value: string): void {
                // Reroute a blob: section URL through srcdoc, reading its text from
                // the registry (CSP #15 blocks fetch(blob:)); fall back to the
                // native setter for non-blob: URLs and on a read failure.
                const blob: Blob | undefined = typeof value === 'string' && value.startsWith('blob:')
                    ? getBlob(value)
                    : undefined;
                if (blob !== undefined) {
                    setSrcdocAsync(this, blob).catch((_error: unknown) => {
                        writeNativeSrc.call(this, value);
                    });
                    return;
                }
                writeNativeSrc.call(this, value);
            },
        });
    }

    /** Loads [blob]'s text into [frame]'s `srcdoc`; rejects when the blob cannot be read. */
    private async _setSrcdocAsync(frame: HTMLIFrameElement, blob: Blob): Promise<void> {
        frame.srcdoc = await blob.text();
    }
}
