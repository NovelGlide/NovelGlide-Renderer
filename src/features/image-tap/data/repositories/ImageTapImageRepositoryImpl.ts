import type { FoliateBlobDataSource } from '../../../../core/foliate/data/data_sources/FoliateBlobDataSource';
import { ImageTapPointerEntity } from '../../domain/entities/ImageTapPointerEntity';
import { ImageTapReleaseEntity } from '../../domain/entities/ImageTapReleaseEntity';
import type { ImageTapImageRepository } from '../../domain/repositories/ImageTapImageRepository';
import type { ImageTapPointerListener } from '../../domain/repositories/ImageTapPointerListener';

/** Listens to the pictures of a section document and reads their bytes (gotcha #18). */
export class ImageTapImageRepositoryImpl implements ImageTapImageRepository {
    constructor(private readonly _foliateBlobDataSource: FoliateBlobDataSource) {}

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

    readDataUrlAsync(src: string): Promise<string | null> {
        return this._foliateBlobDataSource.readDataUrlAsync(src);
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
