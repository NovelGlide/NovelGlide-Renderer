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
 * What hands a picture to the host (gotcha #18) reads it with
 * `readDataUrlAsync()`. `install()` must run at shell startup, before foliate mints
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
     * The picture at [src] as a `data:` URL of its original bytes, read the CSP
     * way (gotchas #15, #18): a `blob:` URL from the registry, never
     * `fetch(blob:)`; anything else by a same-origin fetch. Null when it can't
     * be read.
     */
    async readDataUrlAsync(src: string): Promise<string | null> {
        const blob: Blob | null = await this._resolveBlobAsync(src);
        return blob === null ? null : this._readAsDataUrl(blob);
    }

    private async _resolveBlobAsync(src: string): Promise<Blob | null> {
        // blob: URLs are not fetchable under connect-src 'self' (#15) — read the
        // Blob foliate registered when it minted the URL (the shared registry).
        if (src.startsWith('blob:')) {
            const blob: Blob | undefined = this.get(src);
            if (blob === undefined) {
                // Registry miss: a foliate image blob: URL is always registered
                // (install runs before any book loads), so a miss means a revoked
                // / non-foliate URL — drop the tap (fetch can't recover it under
                // the CSP) and surface why instead of failing silently.
                console.warn(`Image blob: URL not in registry: ${src}`);
                return null;
            }
            return blob;
        }

        // Same-origin http(s) / relative src: connect-src 'self' permits fetch.
        const response: Response = await fetch(src);
        if (!response.ok) {
            // fetch resolves (doesn't throw) on 4xx/5xx; blob() would then encode
            // an error body and ship garbage to the photo viewer.
            console.warn(`Image fetch failed (${response.status}): ${src}`);
            return null;
        }
        return response.blob();
    }

    // FileReader is the platform primitive for Blob → data URL. The onload /
    // onerror closures are inline because they capture the Promise executor's
    // resolve / reject — the renderer named-listener convention targets persistent
    // DOM / bridge listeners, not a one-shot Promise adapter.
    private _readAsDataUrl(blob: Blob): Promise<string> {
        return new Promise<string>((resolve, reject) => {
            const reader: FileReader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
        });
    }

    /**
     * blob:-iframe → `srcdoc` polyfill for WebKit ONLY. On iOS WKWebView a `blob:` URL
     * assigned to an iframe `src` loads as an EMPTY document — no `load` event, no CSP
     * violation, body stays `<body></body>`. Only iframe *navigation* is affected; blob:
     * subresources (img/css) still work. foliate-js loads every EPUB section via a blob:
     * iframe (`paginator.js` `#iframe.src = src`), so the section comes up empty → no
     * pagination → the reader hangs at the host's loading overlay forever. Fix: when an iframe
     * src is set to a blob: URL, load the blob's text through `srcdoc` instead (the section
     * DOM — and thus every CFI — is identical either way). The blob is read straight from the
     * `Blob` via the registry, NOT `fetch(blobURL)`: the strict CSP `connect-src 'self'`
     * (gotcha #15) blocks fetching a blob: URL, and reading the `Blob` also avoids any revoke
     * race. Applies to WebKit only, so Chromium (Android WebView), where blob: iframes work,
     * keeps the cheaper blob: path. See CLAUDE.md gotcha #17.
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
                    setSrcdocAsync(this, blob).catch(() => {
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
