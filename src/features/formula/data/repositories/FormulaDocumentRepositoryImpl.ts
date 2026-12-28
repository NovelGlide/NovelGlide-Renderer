import {
    BOOK_TEXT_DRAWN_FORMULA_CLASS, BOOK_TEXT_DRAWN_FORMULA_SELECTOR,
} from '../../../../core/book-text/domain/entities/BookTextDrawnFormulaClass';
import { BOOK_TEXT_FAILED_FORMULA_CLASS } from '../../../../core/book-text/domain/entities/BookTextFailedFormulaClass';
import { FORMULA_DRAWING_BLEED, FormulaDrawingEntity } from '../../domain/entities/FormulaDrawingEntity';
import type { FormulaElementaryMathDataSource } from '../data_sources/FormulaElementaryMathDataSource';
import type { FormulaNotationDataSource } from '../data_sources/FormulaNotationDataSource';
import type { FormulaDocumentRepository } from '../../domain/repositories/FormulaDocumentRepository';

const MATHML_NAMESPACE = 'http://www.w3.org/1998/Math/MathML';
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** What the page's own rules make of a `math` element: its text colour, size and boxes. */
const PAGE_ATTRIBUTES = ['class', 'style', 'mathsize'];

/**
 * The variables a drawing sets in an element's style. No value holds a `;`, and
 * what others wrote after them (a size to fit the page) has to stay.
 */
const DRAWING_VARIABLES = /(?:; )?--reader-formula-[\w-]+:[^;]*/g;

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

/** The units of a drawn text's `svg` in one `em`. */
const TEXT_UNITS_PER_EM = 1000;

/** A drawn text's box, in `em`: how far it reaches above and below the baseline. */
const TEXT_ASCENT = 0.9;
const TEXT_DEPTH = 0.3;

const TEXT_FONT_FAMILY = 'sans-serif';

/**
 * Reads and writes the `math` elements of a section's document. A drawing is
 * handed to the rules of `book-content.sass` as variables on the element: the
 * rules paint the text colour through it, so it follows the theme.
 */
export class FormulaDocumentRepositoryImpl implements FormulaDocumentRepository {
    constructor(
        private readonly _formulaNotationDataSource: FormulaNotationDataSource,
        private readonly _formulaElementaryMathDataSource: FormulaElementaryMathDataSource,
    ) {}

    parseDocument(text: string, mediaType: string): Document | null {
        const doc = new DOMParser().parseFromString(text, mediaType as DOMParserSupportedType);
        if (doc.querySelector('parsererror') !== null) {
            return null;
        }
        this._removePrefixes(doc);
        return doc;
    }

    findStyledFormulas(doc: Document): Element[] {
        return Array.from(doc.querySelectorAll(BOOK_TEXT_DRAWN_FORMULA_SELECTOR))
            .filter((formula) => this._isColored(formula));
    }

    findFormulas(doc: Document): Element[] {
        return Array.from(doc.getElementsByTagNameNS(MATHML_NAMESPACE, 'math'))
            .filter((formula) => formula.childElementCount > 0
                || formula.textContent!.trim() !== '');
    }

    readSource(formula: Element): string {
        const copy = formula.cloneNode(true) as Element;
        // Read off the document, where the book's stylesheets have them.
        this._writeStylesheetColors(formula, copy);
        // An id says nothing about the look, and would make two equal formulas differ.
        for (const element of [copy, ...Array.from(copy.querySelectorAll('[id]'))]) {
            element.removeAttribute('id');
        }
        // The page gives the element these, so the drawing must not add them again.
        for (const name of PAGE_ATTRIBUTES) {
            copy.removeAttribute(name);
        }
        this._formulaNotationDataSource.rewrite(copy);
        this._formulaElementaryMathDataSource.writeAsTables(copy);
        return new XMLSerializer().serializeToString(copy);
    }

    applyDrawing(formula: Element, drawing: FormulaDrawingEntity): void {
        formula.classList.add(BOOK_TEXT_DRAWN_FORMULA_CLASS);
        // As text: a MathML element has no `style` object in every engine.
        formula.setAttribute('style', [
            (formula.getAttribute('style') ?? '').replace(DRAWING_VARIABLES, ''),
            `--reader-formula-image: ${this._buildUrl(drawing.svg)}`,
            `--reader-formula-colors: ${this._buildUrl(drawing.colorsSvg)}`,
            `--reader-formula-width: ${drawing.width}em`,
            `--reader-formula-height: ${drawing.height}em`,
            `--reader-formula-depth: ${-drawing.depth}em`,
            `--reader-formula-bleed: ${FORMULA_DRAWING_BLEED}em`,
        ].join('; '));
    }

    markFailed(formula: Element): void {
        formula.classList.add(BOOK_TEXT_FAILED_FORMULA_CLASS);
    }

    drawText(text: string): FormulaDrawingEntity {
        const context = document.createElement('canvas').getContext('2d')!;
        context.font = `${TEXT_UNITS_PER_EM}px ${TEXT_FONT_FAMILY}`;
        const width = Math.ceil(context.measureText(text).width);
        const top = -TEXT_ASCENT * TEXT_UNITS_PER_EM;
        const height = TEXT_ASCENT + TEXT_DEPTH;

        const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
        const bleed = FORMULA_DRAWING_BLEED * TEXT_UNITS_PER_EM;
        svg.setAttribute('viewBox', [
            -bleed, top, width + 2 * bleed, height * TEXT_UNITS_PER_EM,
        ].join(' '));
        const line = document.createElementNS(SVG_NAMESPACE, 'text');
        line.setAttribute('font-family', TEXT_FONT_FAMILY);
        line.setAttribute('font-size', `${TEXT_UNITS_PER_EM}`);
        line.textContent = text;
        svg.append(line);
        return new FormulaDrawingEntity(
            new XMLSerializer().serializeToString(svg),
            width / TEXT_UNITS_PER_EM,
            height,
            TEXT_DEPTH,
            null,
        );
    }

    serializeDocument(doc: Document): string {
        return new XMLSerializer().serializeToString(doc);
    }

    /** Whether [formula], in the reader, has a part of another colour than what is around it. */
    private _isColored(formula: Element): boolean {
        const view = formula.ownerDocument.defaultView;
        if (view === null) {
            return false;
        }
        const { color, backgroundColor } = view.getComputedStyle(formula);
        return backgroundColor !== TRANSPARENT
            || Array.from(formula.querySelectorAll('*')).some((element) => {
                const style = view.getComputedStyle(element);
                return style.color !== color || style.backgroundColor !== TRANSPARENT;
            });
    }

    private _buildUrl(svg: string | null): string {
        return svg === null ? 'none' : `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    }

    /**
     * Writes on [copy] the colours the page gives the elements of [formula],
     * as the attributes MathJax reads. A document in no frame has none yet.
     */
    private _writeStylesheetColors(formula: Element, copy: Element): void {
        const view = formula.ownerDocument.defaultView;
        if (view === null) {
            return;
        }
        const { backgroundColor: ownBackground } = view.getComputedStyle(formula);
        if (ownBackground !== TRANSPARENT) {
            copy.setAttribute('mathbackground', ownBackground);
        }
        const copies = Array.from(copy.querySelectorAll('*'));
        Array.from(formula.querySelectorAll('*')).forEach((element, index) => {
            const { color, backgroundColor } = view.getComputedStyle(element);
            if (color !== view.getComputedStyle(element.parentElement!).color) {
                copies[index].setAttribute('mathcolor', color);
            }
            if (backgroundColor !== TRANSPARENT) {
                copies[index].setAttribute('mathbackground', backgroundColor);
            }
        });
    }

    /**
     * Gives each `m:math` and what is in it the plain name. The iframe of a
     * WebKit section reads the text as HTML (CLAUDE.md #17), which knows no
     * prefixes: the formula would be an unknown element there, shown as text.
     * The nodes keep their places, so no CFI changes.
     */
    private _removePrefixes(doc: Document): void {
        for (const element of Array.from(doc.getElementsByTagNameNS(MATHML_NAMESPACE, '*'))) {
            if (element.prefix !== null) {
                const plain = doc.createElementNS(MATHML_NAMESPACE, element.localName);
                for (const { namespaceURI, name, value } of Array.from(element.attributes)) {
                    plain.setAttributeNS(namespaceURI, name, value);
                }
                plain.append(...Array.from(element.childNodes));
                element.replaceWith(plain);
            }
        }
        // Often on the root. Left there, the serializer would write it again.
        for (const element of Array.from(doc.querySelectorAll('*'))) {
            for (const { prefix, name, value } of Array.from(element.attributes)) {
                if (prefix === 'xmlns' && value === MATHML_NAMESPACE) {
                    element.removeAttribute(name);
                }
            }
        }
    }
}
