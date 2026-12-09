import { FoliateBlobDataSource } from '@src/core/foliate/data/data_sources/FoliateBlobDataSource';

/**
 * The `FoliateBlobDataSource` a test builds the reader with: jsdom has no
 * `URL.createObjectURL`, so nothing is installed, and each test seeds the
 * `Blob` that [getMock] answers for a `blob:` URL.
 */
export class FakeFoliateBlobDataSource extends FoliateBlobDataSource {
    /** What `get` answers; reads `undefined` for a URL the test did not seed. */
    readonly getMock = jest.fn<Blob | undefined, [string]>();

    install(): void {}

    installIframeSrcdocPolyfill(): void {}

    get(url: string): Blob | undefined {
        return this.getMock(url);
    }
}
