import type { LookupBlockTextEntity } from '../entities/LookupBlockTextEntity';
import type { LookupTapEntity } from '../entities/LookupTapEntity';
import type { LookupTextPointEntity } from '../entities/LookupTextPointEntity';
import type { LookupTextSpanEntity } from '../entities/LookupTextSpanEntity';
import type { LookupWordPlaceEntity } from '../entities/LookupWordPlaceEntity';
import type { LookupTapListener } from './LookupTapListener';

/** A section document's side of tap-to-lookup: its pointers, selection and tapped text. */
export interface LookupDocumentRepository {
    /** Tells [listener] of each `pointerdown` and `pointerup` in [doc]. */
    listenTaps(doc: Document, listener: LookupTapListener): void;

    /** Whether [doc] holds a selection that is not collapsed: a drag-to-select. */
    hasSelection(doc: Document): boolean;

    /**
     * Whether the tap landed on an element that acts on a tap by itself (a
     * link, a summary, a form control…), whose own action takes it.
     */
    isOnControl(tap: LookupTapEntity): boolean;

    /**
     * The character under the tap when it falls in text the reader can see
     * there (gotcha #42); null for a tap on empty space or on a
     * reading the book writes beside its characters (`<rt>`).
     */
    findTappedText(tap: LookupTapEntity): LookupTextPointEntity | null;

    /**
     * The text of the block [point] is in, read across its inline elements
     * and without the readings beside the characters (`<rt>`), with where
     * [point], which is in no reading, and its text node fall in it. A space
     * stands where the text on the two sides is not one word: at a `<br>`, an
     * image or a block, and around the number of a footnote.
     */
    readBlockText(point: LookupTextPointEntity): LookupBlockTextEntity;

    /**
     * The part of {@link readBlockText} around [point] with no such space in it:
     * from the `<br>`, image, block or footnote number before [point] to the one
     * after it. A chapter written as one block with a `<br>` for each line is
     * read a line at a time.
     */
    readUnbrokenText(point: LookupTextPointEntity): LookupBlockTextEntity;

    /**
     * The text of the block [point] is in as the reader reads its lines: as
     * {@link readBlockText}, but with a line break for each `<br>` and each
     * block in it, and nothing around the number of a footnote. Null when
     * [point] is in a reading itself.
     */
    readBlockLines(doc: Document, point: LookupTextPointEntity): LookupBlockTextEntity | null;

    /**
     * A range over [span] of the text of the block [point] is in, as
     * {@link readBlockText} reads it, across its inline elements.
     */
    buildBlockRange(doc: Document, point: LookupTextPointEntity, span: LookupTextSpanEntity): Range;

    /**
     * The boxes of the characters [range] covers, on each line, without those
     * of the readings the book writes beside them.
     */
    listTextBoxes(range: Range): DOMRect[];

    /** Takes away the selection the platform made for the tap in [doc]. */
    clearSelection(doc: Document): void;

    /**
     * Where the [length] characters from [start] of [point]'s text node are,
     * their box scaled by [scale] (the frame's, gotcha #43) into the
     * WebView's viewport; null when they have no box.
     */
    findWordPlace(
        doc: Document,
        point: LookupTextPointEntity,
        start: number,
        length: number,
        scale: number,
    ): LookupWordPlaceEntity | null;
}
