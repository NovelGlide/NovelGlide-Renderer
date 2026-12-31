import type { FormulaDrawingEntity } from '../entities/FormulaDrawingEntity';

/** The formulas in a section's document, before foliate loads it. */
export interface FormulaDocumentRepository {
    /** [text] parsed as [mediaType]; null when it is not well-formed. */
    parseDocument(text: string, mediaType: string): Document | null;

    /** The formulas of [doc] that hold something, in document order. */
    findFormulas(doc: Document): Element[];

    /**
     * The drawn formulas of [doc], a document in the reader, with a
     * background, or a part of another colour than the rest.
     */
    findStyledFormulas(doc: Document): Element[];

    /**
     * [formula] as MathML text to draw it from, with the colours the page
     * gives its parts once it is in the reader. [formula] itself stays as it is.
     */
    readSource(formula: Element): string;

    /** Has [formula] shown as [drawing]. Only its attributes change. */
    applyDrawing(formula: Element, drawing: FormulaDrawingEntity): void;

    /** Says on [formula] that what it shows is only a text in place of it. */
    markFailed(formula: Element): void;

    /** [text] drawn the way a formula is, on one line. */
    drawText(text: string): FormulaDrawingEntity;

    /** [doc] as text again. */
    serializeDocument(doc: Document): string;
}
