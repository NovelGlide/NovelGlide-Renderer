import type { FoliateBlobDataSource } from '../../../../core/foliate/data/data_sources/FoliateBlobDataSource';
import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { SharedFrameScaleReader } from '../../../../core/shared/domain/services/SharedFrameScaleReader';
import { ImageTapClickDto } from '../../data/data_transfer_objects/ImageTapClickDto';
import { ImageTapOriginEntity } from '../entities/ImageTapOriginEntity';

// Max pointer movement (screen px) between pointerdown and pointerup that
// still counts as a tap rather than a page-turn drag. In screen pixels, not
// the document's: a fixed-layout page is scaled to fit (gotcha #43), so the
// same finger travel is more or fewer of its pixels.
const TAP_SLOP_PX = 10;

// How long a finger may stay down and still tap. Held longer it is a long
// press: the platform's own (select the text under it, a picture's menu), not
// a request to open the picture. The platform's long press is 500 ms.
const TAP_MAX_HOLD_MS = 500;

/** What the container hands a `ImageTapService`. */
export interface ImageTapServiceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly foliateBlobDataSource: FoliateBlobDataSource;
}

/**
 * Opens the tapped EPUB image in Flutter's photo viewer.
 *
 * Attaches per-section-document pointer listeners to every `<img>` and SVG
 * `<image>` — SVG `<image>` is covered because calibre full-page covers wrap the
 * raster in `<svg><image href=…>`, which a plain `img` lookup misses. pointerup
 * (not click) is used because WKWebView withholds `click` on non-interactive
 * `<img>`/`<image>`; a pointerdown origin is recorded so a page-turn swipe over an
 * image is rejected and only a stationary tap opens it.
 *
 * The bytes are read from the shared `FoliateBlobDataSource` (CSP connect-src 'self' #15
 * blocks fetch(blob:); foliate serves images as blob: URLs) and shipped as a data
 * URL — the URL path is uniform for `<img>`/`<image>` and preserves the original
 * encoding (canvas.drawImage cannot size an SVGImageElement and risks a tainted-
 * canvas failure on WebKit). See CLAUDE.md gotcha #18.
 *
 * Only a tap opens the picture: moved under {@link TAP_SLOP_PX} (as the
 * screen shows it, whatever scale a fixed-layout page is drawn at). A swipe is
 * the page turn. On a fixed-layout book the tap is also one finger, held under
 * {@link TAP_MAX_HOLD_MS}: a long press is the platform's own and a second
 * finger makes a pinch. A reflowable book has the movement guard alone.
 */
export class ImageTapService {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;
    private readonly _foliateBlobDataSource: FoliateBlobDataSource;
    private readonly _frameScaleReader = new SharedFrameScaleReader();

    /** Section docs already wired with the pointer listeners (attach-once). */
    private readonly _attachedDocs: WeakSet<Document> = new WeakSet();

    /**
     * Pointer-down position per active pointer, keyed by pointerId. Set on an
     * image's pointerdown, consumed on its pointerup to reject swipes (a page-turn
     * drag travels far past the tap threshold). Keyed by pointer so concurrent
     * touches on different images (multi-image pages) don't clobber each other;
     * cleared on pointerup / pointercancel.
     */
    private readonly _tapOriginMap: Map<number, ImageTapOriginEntity> = new Map();

    constructor({ flutterChannelDataSource, foliateBlobDataSource }: ImageTapServiceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
        this._foliateBlobDataSource = foliateBlobDataSource;
    }

    /**
     * Wire the tap listeners for one section document. Idempotent per Document.
     * [isFixedLayout] is whether the document belongs to a fixed-layout book
     * (gotcha #43): only then do the one-finger and hold rules apply; a
     * reflowable book keeps gotcha #18's rule, a movement guard alone.
     */
    attachToDoc(doc: Document, isFixedLayout: boolean): void {
        if (this._attachedDocs.has(doc)) {
            return;
        }
        this._attachedDocs.add(doc);

        const images: Element[] = [
            ...doc.getElementsByTagName('img'),
            ...doc.getElementsByTagName('image'),
        ];
        for (const image of images) {
            image.addEventListener('pointerdown', this._onPointerDown.bind(this, isFixedLayout));
            image.addEventListener('pointerup', this._onPointerUp.bind(this, image, isFixedLayout));
            image.addEventListener('pointercancel', this._onPointerCancel.bind(this));
        }
    }

    private _onPointerDown(isFixedLayout: boolean, event: Event): void {
        const pointer: PointerEvent = event as PointerEvent;
        if (isFixedLayout && !pointer.isPrimary) {
            // A second finger: a pinch or a two-finger swipe, not a tap, and
            // it ends the first finger's tap too.
            this._tapOriginMap.clear();
            return;
        }
        this._tapOriginMap.set(
            pointer.pointerId,
            new ImageTapOriginEntity(pointer.clientX, pointer.clientY, pointer.timeStamp),
        );
    }

    private _onPointerUp(image: Element, isFixedLayout: boolean, event: Event): void {
        const pointer: PointerEvent = event as PointerEvent;
        const origin = this._tapOriginMap.get(pointer.pointerId);
        this._tapOriginMap.delete(pointer.pointerId);

        // No recorded origin (a swipe usually fires pointercancel instead, cleaned
        // up there) — nothing to open.
        if (origin === undefined) {
            return;
        }
        const scale: number = this._frameScaleReader.readScale(image.ownerDocument);
        const travel: number = scale
            * Math.hypot(pointer.clientX - origin.x, pointer.clientY - origin.y);
        if (travel > TAP_SLOP_PX) {
            // Movement exceeded the tap threshold (a page-turn drag) — don't open.
            return;
        }
        if (isFixedLayout && pointer.timeStamp - origin.time > TAP_MAX_HOLD_MS) {
            // Held down: a long press is the platform's own, not a tap.
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        this._sendToViewerAsync(image).catch((error: unknown) => {
            // Best-effort capture: a failure must not break page turning.
            console.warn(`Image capture failed: ${error}`);
        });
    }

    private _onPointerCancel(event: Event): void {
        const pointer: PointerEvent = event as PointerEvent;
        this._tapOriginMap.delete(pointer.pointerId);
    }

    /**
     * Resolves the tapped element's source URL and ships the original image bytes
     * to Flutter as a data URL. The URL path is uniform for `<img>` and SVG
     * `<image>` and preserves the original encoding.
     */
    private async _sendToViewerAsync(image: Element): Promise<void> {
        // Resolve the tapped element's source URL (uniform for <img> + <image>).
        const src: string | null = this._resolveSource(image);
        if (src === null) {
            // No resolvable source — nothing to open.
            return;
        }

        // CSP-safe byte resolution: blob: → registry, else same-origin fetch.
        const blob: Blob | null = await this._resolveBlobAsync(src);
        if (blob === null) {
            // Unreadable source (registry miss / fetch failure) — already warned.
            return;
        }

        // Ship the original bytes as a data URL over the bridge.
        const dataUrl: string = await this._readAsDataUrl(blob);
        this._flutterChannelDataSource.send('imageClick', new ImageTapClickDto(dataUrl));
    }

    private async _resolveBlobAsync(src: string): Promise<Blob | null> {
        // blob: URLs are not fetchable under connect-src 'self' (#15) — read the
        // Blob foliate registered when it minted the URL (the shared registry).
        if (src.startsWith('blob:')) {
            const blob: Blob | undefined = this._foliateBlobDataSource.get(src);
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

    /**
     * Realm-safe element-kind check: `image` belongs to the iframe's document, so
     * its `<img>` elements are instances of the iframe realm's HTMLImageElement,
     * not the outer window's — `instanceof` would be false. `localName` is reliable
     * ('img' for HTML `<img>`, 'image' for SVG `<image>`).
     */
    private _resolveSource(image: Element): string | null {
        if (image.localName === 'img') {
            const img: HTMLImageElement = image as HTMLImageElement;
            return img.currentSrc || img.src || null;
        }

        const href: string | null = image.getAttribute('href')
            ?? image.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
        if (href === null) {
            return null;
        }

        // The handler runs in the outer realm, so a relative href would resolve
        // against the wrong document — resolve against the iframe's own base.
        // foliate rewrites resource hrefs to absolute blob: URLs; a non-rewritten
        // relative href against a blob: baseURI throws (blob: can't be a base) —
        // return it as-is so the fetch fallback surfaces a clean miss, not a throw.
        try {
            return new URL(href, image.ownerDocument.baseURI).href;
        } catch {
            return href;
        }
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
}
