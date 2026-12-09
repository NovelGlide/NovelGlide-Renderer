import type { FoliateBlobDataSource } from '../../../../core/foliate/data/data_sources/FoliateBlobDataSource';
import { ImageTapPointerEntity } from '../../domain/entities/ImageTapPointerEntity';
import { ImageTapReleaseEntity } from '../../domain/entities/ImageTapReleaseEntity';
import type { ImageTapImageRepository } from '../../domain/repositories/ImageTapImageRepository';
import type { ImageTapPointerListener } from '../../domain/repositories/ImageTapPointerListener';

/** What the container hands an `ImageTapImageRepositoryImpl`. */
export interface ImageTapImageRepositoryImplDependencies {
    readonly foliateBlobDataSource: FoliateBlobDataSource;
}

/**
 * Reads a picture's bytes the CSP way (gotcha #15, #18): a `blob:` URL from
 * the Blob foliate registered when it minted the URL, never `fetch(blob:)`;
 * anything else by a same-origin fetch.
 */
export class ImageTapImageRepositoryImpl implements ImageTapImageRepository {
    private readonly _foliateBlobDataSource: FoliateBlobDataSource;

    constructor({ foliateBlobDataSource }: ImageTapImageRepositoryImplDependencies) {
        this._foliateBlobDataSource = foliateBlobDataSource;
    }

    listenImagePointers(doc: Document, listener: ImageTapPointerListener): void {
        // SVG `<image>` too: calibre's full-page covers wrap the picture in
        // `<svg><image href=…>`, which a plain `img` lookup misses.
        const images: Element[] = [
            ...doc.getElementsByTagName('img'),
            ...doc.getElementsByTagName('image'),
        ];
        for (const image of images) {
            image.addEventListener('pointerdown', (event: Event) => {
                listener.onImagePointerDown(this._readPointer(event));
            });
            image.addEventListener('pointerup', (event: Event) => {
                const release = new ImageTapReleaseEntity(
                    this._readPointer(event),
                    image.ownerDocument,
                    this._resolveSource(image),
                );
                if (listener.onImagePointerUp(release)) {
                    event.preventDefault();
                    event.stopPropagation();
                }
            });
            image.addEventListener('pointercancel', (event: Event) => {
                listener.onImagePointerCancel(this._readPointer(event));
            });
        }
    }

    async readDataUrlAsync(src: string): Promise<string | null> {
        const blob: Blob | null = await this._resolveBlobAsync(src);
        return blob === null ? null : this._readAsDataUrl(blob);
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

    private _readPointer(event: Event): ImageTapPointerEntity {
        const pointer = event as PointerEvent;
        return new ImageTapPointerEntity(
            pointer.pointerId,
            pointer.isPrimary,
            pointer.clientX,
            pointer.clientY,
            pointer.timeStamp,
        );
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
}
