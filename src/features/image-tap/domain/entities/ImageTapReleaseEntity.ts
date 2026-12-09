import type { ImageTapPointerEntity } from './ImageTapPointerEntity';

/**
 * A pointer let go of a picture: the [pointer], the [doc] the picture is in
 * and the picture's source URL, resolved against that document ([source];
 * null when it names none).
 */
export class ImageTapReleaseEntity {
    constructor(
        readonly pointer: ImageTapPointerEntity,
        readonly doc: Document,
        readonly source: string | null,
    ) {}
}
