import type { WideContentPointerEntity } from '../entities/WideContentPointerEntity';
import type { WideContentReleaseEntity } from '../entities/WideContentReleaseEntity';

/** Who is told of the pointers on a section document's tables. */
export interface WideContentTapListener {
    onContentPointerDown(pointer: WideContentPointerEntity): void;

    /**
     * A pointer let go of a table. Answers whether that was a tap it takes:
     * the event then goes no further (no word lookup).
     */
    onContentPointerUp(release: WideContentReleaseEntity): boolean;

    onContentPointerCancel(pointer: WideContentPointerEntity): void;

    /** A screen reader pressed the badge of [content]. */
    onBadgePressed(content: Element): void;
}
