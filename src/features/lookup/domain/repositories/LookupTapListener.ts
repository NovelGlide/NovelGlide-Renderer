import type { LookupPointerEntity } from '../entities/LookupPointerEntity';
import type { LookupTapEntity } from '../entities/LookupTapEntity';

/** Who is told of the pointers on a section document. */
export interface LookupTapListener {
    onTapStart(pointer: LookupPointerEntity): void;

    onTapEnd(tap: LookupTapEntity): void;
}
