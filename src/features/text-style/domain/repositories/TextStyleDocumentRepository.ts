import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import type { TextStyleTextColorEntity } from '../entities/TextStyleTextColorEntity';
import type { TextStyleVariablesEntity } from '../entities/TextStyleVariablesEntity';

/** A section document's side of the text style: its root's variables and its texts' colours. */
export interface TextStyleDocumentRepository {
    /**
     * Writes [variables] on [doc]'s root, where `book-content.sass` reads them.
     */
    writeVariables(doc: Document, variables: TextStyleVariablesEntity): void;

    /**
     * The colours the book gives the texts of [doc] and paints behind them, in groups
     * of texts that share both. Has every text of a group take the colour
     * {@link writeTextColors} gives that group. The styles are read once, the first
     * time, which is to be when [doc] loads; a later call groups the texts again by what
     * is known of the pictures and the layout since. None once [doc]'s frame is gone (no window).
     */
    groupTextColors(doc: Document): TextStyleTextColorEntity[];

    /**
     * Writes the colour each group {@link groupTextColors} last gave for [doc] is shown
     * in, in the same order; null for the reader's own.
     */
    writeTextColors(doc: Document, colors: readonly (SharedCssColorEntity | null)[]): void;

    /**
     * Completes once the background pictures of [doc] are read and it is laid out, with
     * whether what is behind its texts may have changed by that.
     */
    finishBackdropsAsync(doc: Document): Promise<boolean>;

    /**
     * Has `book-content.sass` read the line heights the book sets in [doc], which
     * the reader's is a multiple of. Call it once, when [doc] loads.
     */
    exposeBookLineHeights(doc: Document): void;

    /** Whether the book writes readings of its own anywhere in [doc]; a blank one is none. */
    hasRubyReadings(doc: Document): boolean;

    /**
     * Has the readings the book writes in [doc] stand aside for a highlight's
     * line where [doc]'s text is vertical, and stay in place where it is not.
     */
    writeRubyOffset(doc: Document): void;

    /**
     * Puts the readings the book writes in [doc] as far from their characters as
     * the reading aid's own stand: 5 px in vertical Japanese, right beside them in
     * Chinese and horizontal text. An engine sets a reading beside its
     * character's box, and how wide that is depends on the font and its size, so
     * this measures the first usual one laid out and corrects them all by it. Lays
     * [doc] out; call it once a new font size is laid out.
     */
    alignRubyReadings(doc: Document): void;

    /** Completes once the fonts [doc]'s text is laid out in have loaded. */
    waitForFontsAsync(doc: Document): Promise<void>;
}
