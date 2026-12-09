/** Reads the bytes of a picture a section document shows. */
export interface ImageTapImageRepository {
    /**
     * The picture at [src] as a `data:` URL of its original bytes; null when
     * they cannot be read (a `blob:` URL foliate did not register, a failed
     * fetch).
     */
    readDataUrlAsync(src: string): Promise<string | null>;
}
