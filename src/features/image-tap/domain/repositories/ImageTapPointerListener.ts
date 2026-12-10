import type { ImageTapPointerEntity } from '../entities/ImageTapPointerEntity';
import type { ImageTapReleaseEntity } from '../entities/ImageTapReleaseEntity';

/** Who is told of the pointers on a section document's pictures. */
export interface ImageTapPointerListener {
    onImagePointerDown(pointer: ImageTapPointerEntity): void;

    /**
     * A pointer let go of a picture. Answers whether that was a tap it takes:
     * the event then goes no further (no page turn, no text selection).
     */
    onImagePointerUp(release: ImageTapReleaseEntity): boolean;

    onImagePointerCancel(pointer: ImageTapPointerEntity): void;
}
