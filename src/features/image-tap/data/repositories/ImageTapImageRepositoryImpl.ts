import type { FoliateBlobDataSource } from '../../../../core/foliate/data/data_sources/FoliateBlobDataSource';
import type { ImageTapImageRepository } from '../../domain/repositories/ImageTapImageRepository';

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
}
