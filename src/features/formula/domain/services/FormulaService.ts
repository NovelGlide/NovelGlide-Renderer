import type { FoliateSectionTextListener } from '../../../../core/foliate/domain/repositories/FoliateSectionTextListener';
import type { FormulaDrawingEntity } from '../entities/FormulaDrawingEntity';
import type { FormulaDocumentRepository } from '../repositories/FormulaDocumentRepository';
import type { FormulaHostRepository } from '../repositories/FormulaHostRepository';
import type { FormulaRenderingRepository } from '../repositories/FormulaRenderingRepository';

/** A `math` start tag, with or without a namespace prefix. */
const FORMULA_TAG = /<(?:[\w.-]+:)?math[\s/>]/i;

/**
 * How many drawings are kept. A chapter is loaded again when it is preloaded,
 * photographed or read aloud, and a chapter full of formulas has a few
 * hundred different ones.
 */
const MAX_KEPT_DRAWINGS = 1000;

/**
 * Shows the MathML formulas of a book as MathJax draws them.
 *
 * It works on a section's text before foliate loads it, so the first layout
 * already has every formula at its final size. The MathML stays in the
 * document as the book wrote it, so no CFI changes and search still finds it.
 * A formula that can't be drawn shows a short text from the host instead.
 */
export class FormulaService implements FoliateSectionTextListener {
    private _errorText: string = '';

    /** The drawings by their MathML, the one used longest ago first; null for one that failed. */
    private readonly _drawingsBySource: Map<string, FormulaDrawingEntity | null> = new Map();

    constructor(
        private readonly _formulaHostRepository: FormulaHostRepository,
        private readonly _formulaDocumentRepository: FormulaDocumentRepository,
        private readonly _formulaRenderingRepository: FormulaRenderingRepository,
    ) {
        this._formulaHostRepository.listenErrorText((text) => {
            this._errorText = text;
        });
    }

    async onSectionTextLoadedAsync(text: string, mediaType: string): Promise<string> {
        if (!FORMULA_TAG.test(text)) {
            return text;
        }
        const doc = this._formulaDocumentRepository.parseDocument(text, mediaType);
        if (doc === null) {
            return text;
        }
        const formulas = this._formulaDocumentRepository.findFormulas(doc);
        const sources = formulas
            .map((formula) => this._formulaDocumentRepository.readSource(formula));
        const drawingsBySource = await this._findDrawingsAsync(new Set(sources));
        formulas.forEach((formula, index) => {
            const drawing = drawingsBySource.get(sources[index]);
            if (!drawing) {
                this._formulaDocumentRepository.markFailed(formula);
            }
            this._formulaDocumentRepository.applyDrawing(
                formula,
                drawing ?? this._formulaDocumentRepository.drawText(this._errorText),
            );
        });
        return this._formulaDocumentRepository.serializeDocument(doc);
    }

    /**
     * Draws again the formulas of [doc], now in the reader, whose parts the
     * book's stylesheets colour. The size stays, so nothing is laid out again.
     */
    redrawStyledFormulas(doc: Document): void {
        this._drawStyledFormulasAsync(doc).catch((error: unknown) => console.error(error));
    }

    private async _drawStyledFormulasAsync(doc: Document): Promise<void> {
        const formulas = this._formulaDocumentRepository.findStyledFormulas(doc);
        const sources = formulas
            .map((formula) => this._formulaDocumentRepository.readSource(formula));
        const drawingsBySource = await this._findDrawingsAsync(new Set(sources));
        formulas.forEach((formula, index) => {
            const drawing = drawingsBySource.get(sources[index]);
            if (drawing) {
                this._formulaDocumentRepository.applyDrawing(formula, drawing);
            }
        });
    }

    /**
     * The drawing of each of [sources], drawing those not kept; null for one
     * that can't be drawn. One missing here is asked for again at the next load.
     */
    private async _findDrawingsAsync(
        sources: ReadonlySet<string>,
    ): Promise<Map<string, FormulaDrawingEntity | null>> {
        const found = new Map<string, FormulaDrawingEntity | null>();
        const missing: string[] = [];
        for (const source of sources) {
            const drawing = this._drawingsBySource.get(source);
            if (drawing === undefined) {
                missing.push(source);
            } else {
                found.set(source, drawing);
            }
        }
        if (missing.length > 0) {
            try {
                const drawings = await this._formulaRenderingRepository.drawAsync(missing);
                drawings.forEach((drawing, source) => found.set(source, drawing));
            } catch (error: unknown) {
                console.error('[Formula] no formula could be drawn', error);
            }
        }
        this._keepDrawings(found);
        return found;
    }

    private _keepDrawings(drawings: ReadonlyMap<string, FormulaDrawingEntity | null>): void {
        for (const [source, drawing] of drawings) {
            this._drawingsBySource.delete(source);
            this._drawingsBySource.set(source, drawing);
        }
        const surplus = this._drawingsBySource.size - MAX_KEPT_DRAWINGS;
        for (const source of [...this._drawingsBySource.keys()].slice(0, Math.max(0, surplus))) {
            this._drawingsBySource.delete(source);
        }
    }
}
