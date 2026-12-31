import type { ReadingAidTextStyleEntity } from '../entities/ReadingAidTextStyleEntity';

/** A section document as the reading aid reads it: its text, its layout and its reserve. */
export interface ReadingAidDocumentRepository {
    /** Whether [doc] has a body yet: a preload slot mid-load may not (gotcha #16). */
    hasBody(doc: Document): boolean;

    /** The writing mode [doc]'s body computes to; '' once its frame is gone. Forces a layout. */
    readWritingMode(doc: Document): string;

    /**
     * All the text of [doc]'s body, `<script>` and `<style>` included; none
     * when it has no body (a fixed-layout page of one picture is an SVG
     * document).
     */
    readBodyText(doc: Document): string | undefined;

    /** Every text node of [doc]'s body, in document order. */
    listTextNodes(doc: Document): Text[];

    /**
     * How far, in em, a reading that ends at [offset] in [node], the last or first
     * one there, may reach over the text after it ([isAfter]) or before it: to the
     * text the book gives a reading of its own, or half of the way to the next
     * kanji, whose reading may reach out too. Infinity when the line's text ends
     * before either.
     */
    findRoomBeside(node: Text, offset: number, isAfter: boolean): number;

    /** The colour each of [nodes] is shown in, in their order; none where no style is computed. */
    readTextColors(nodes: readonly Text[]): (string | undefined)[];

    /** How [node]'s parent computes its text. */
    readTextStyle(node: Text): ReadingAidTextStyleEntity;

    /**
     * The box of the one character [range] holds, set in [style], without the letter
     * spacing after it or its share of a justified line's spare space, wherever
     * the browser puts that: after the character, before it, or both. As thick as the
     * line's text. Null when the character has no box.
     */
    measureGlyphBox(
        range: Range,
        style: ReadingAidTextStyleEntity,
        isVertical: boolean,
    ): DOMRect | null;

    /**
     * How far below the top of its box, in px, a character of [node] has the
     * middle of its strokes, for horizontal text set in [style] in a box
     * [boxHeight] px high. The box is as high as the font's ascent and descent,
     * so this differs from font to font. The middle of the box when no font
     * measured is as high as it (an enlarged first letter's box, say).
     */
    measureGlyphMiddle(node: Text, style: ReadingAidTextStyleEntity, boxHeight: number): number;

    /**
     * A read-only range over [length] characters of [node] from [start],
     * for the overlayer to anchor a reading to; null when they have no box.
     * The overlayer keeps it and reads its boxes again on every redraw.
     */
    buildReadingRange(node: Text, start: number, length: number): Range | null;

    /**
     * Makes the first-line indents (`text-indent`) in [doc]'s own styles widen
     * with the characters under zhuyin, so an indent of two characters is still
     * two characters wide. They have the book's own width while the zhuyin class
     * is off the root. A hanging (negative) indent keeps its width.
     * Calling it again on the same document changes nothing.
     */
    widenFirstLineIndents(doc: Document): void;

    /**
     * Insets [doc]'s column host by [reserve] at the block start, so the
     * first column's reading clears foliate's page clip.
     */
    reserveVerticalEdge(doc: Document, reserve: string): void;

    /** Takes the vertical edge reserve off [doc]; nothing where none was set. */
    releaseVerticalEdge(doc: Document): void;
}
