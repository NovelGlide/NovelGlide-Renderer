/** `imageClick {src}`: an image the reader tapped; [src] is its original bytes as a data URL. */
export class ImageTapClickDto {
    constructor(readonly src: string) {}
}
