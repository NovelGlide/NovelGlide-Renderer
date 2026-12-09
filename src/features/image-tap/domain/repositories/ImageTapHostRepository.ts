/** What Flutter is told of a tapped picture. */
export interface ImageTapHostRepository {
    /** Hands Flutter the tapped picture's bytes as a `data:` URL, to open in its viewer. */
    sendImageClick(dataUrl: string): void;
}
