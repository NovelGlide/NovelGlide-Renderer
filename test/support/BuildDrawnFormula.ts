import { FormulaElementaryMathDataSource } from '@src/features/formula/data/data_sources/FormulaElementaryMathDataSource';
import { FormulaNotationDataSource } from '@src/features/formula/data/data_sources/FormulaNotationDataSource';
import { FormulaDocumentRepositoryImpl } from '@src/features/formula/data/repositories/FormulaDocumentRepositoryImpl';
import { FormulaDrawingEntity } from '@src/features/formula/domain/entities/FormulaDrawingEntity';

/**
 * A `math` element of the page, drawn as `features/formula/` draws one. jsdom
 * gives a MathML element no `style`, so it borrows one with the same text.
 */
export function buildDrawnFormula(svg: string = '<svg/>', colorsSvg: string | null = null): MathMLElement {
    const formula = document.createElementNS('http://www.w3.org/1998/Math/MathML', 'math');
    formula.append(document.createElementNS('http://www.w3.org/1998/Math/MathML', 'mi'));
    // jsdom reads no style that starts with a `;`.
    formula.setAttribute('style', 'color: red');
    new FormulaDocumentRepositoryImpl(new FormulaNotationDataSource(), new FormulaElementaryMathDataSource())
        .applyDrawing(formula, new FormulaDrawingEntity(svg, 12.5, 2, 0.75, colorsSvg));
    const { style } = document.createElement('i');
    style.cssText = formula.getAttribute('style')!;
    Object.defineProperty(formula, 'style', { value: style });
    return formula as MathMLElement;
}

/** Has [formula] drawn in [color] on the page: jsdom works out no style of a MathML element. */
export function mockFormulaStyle(formula: MathMLElement, color: string): void {
    const readComputedStyle = window.getComputedStyle.bind(window);
    jest.spyOn(window, 'getComputedStyle').mockImplementation((element) => (
        element === formula
            ? { color, getPropertyValue: (name: string) => formula.style.getPropertyValue(name) } as CSSStyleDeclaration
            : readComputedStyle(element)
    ));
}
