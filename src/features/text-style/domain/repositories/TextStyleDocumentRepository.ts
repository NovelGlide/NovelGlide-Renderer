import type { TextStyleBackgroundEntity } from '../entities/TextStyleBackgroundEntity';
import type { TextStyleVariablesEntity } from '../entities/TextStyleVariablesEntity';

/** A section document's side of the text style: its root's variables and its background. */
export interface TextStyleDocumentRepository {
    /**
     * Writes [variables] on [doc]'s root, where `book-content.sass` reads them,
     * with the class that turns the reader's text colour off for `inherit`.
     */
    writeVariables(doc: Document, variables: TextStyleVariablesEntity): void;

    /**
     * Has each element of [doc] with a solid background of its own keep the text
     * colour the book gives it, whatever the reader's is: a box the book painted
     * for that colour. One the book gives a colour of its own needs nothing.
     * Leaves the reader's colour off, so {@link writeVariables} comes after it.
     */
    keepBookColorOnPaintedBlocks(doc: Document): void;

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

    /**
     * What [doc] paints behind its text: its body's computed background, or its
     * root's where the body has none; null once its frame is gone (no window).
     */
    readBackground(doc: Document): TextStyleBackgroundEntity | null;
}
