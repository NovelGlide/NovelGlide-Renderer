import { WideContentFormulaDataSource } from '@src/features/wide-content/data/data_sources/WideContentFormulaDataSource';
import { buildDrawnFormula, mockFormulaStyle } from '../../../../support/BuildDrawnFormula';

/**
 * `WideContentFormulaDataSource`: a drawn formula as the host gets it.
 *
 * Techniques: equivalence partitioning (with and without colours of its own,
 * with and without a drawing inside the drawing), and the variables
 * `features/formula/` really writes.
 */
describe('WideContentFormulaDataSource', () => {
    const SVG = 'http://www.w3.org/2000/svg';
    const PURPLE = 'rgb(128, 0, 128)';
    const dataSource = new WideContentFormulaDataSource();

    /** The copy of [formula] in a purple paragraph, drawn in [color] there. */
    function read(formula: MathMLElement, color: string = PURPLE): Element {
        document.body.innerHTML = '<p style="color: rgb(128, 0, 128)"></p>';
        document.querySelector('p')!.append(formula);
        mockFormulaStyle(formula, color);
        return dataSource.buildCopy(formula, document.implementation.createHTMLDocument());
    }

    function parseImage(copy: Element): Element {
        return new DOMParser().parseFromString(copy.getAttribute('data-formula-image')!, 'image/svg+xml').documentElement;
    }

    afterEach(() => {
        jest.restoreAllMocks();
        document.body.replaceChildren();
    });

    it('says how large the drawing is and what it looks like', () => {
        const image = `<svg xmlns="${SVG}" viewBox="0 0 1 1"><path d="M(1)"/></svg>`;
        const copy = read(buildDrawnFormula(image));

        expect(copy.localName).toBe('span');
        expect(copy.ownerDocument).not.toBe(document);
        expect(Object.fromEntries(Array.from(copy.attributes, ({ name, value }) => [name, value]))).toEqual({
            'data-formula-width': '12.5',
            'data-formula-height': '2',
            'data-formula-depth': '-0.75',
            'data-formula-bleed': '0.2',
            'data-formula-image': image,
        });
    });

    it('a formula with colours of its own has a picture of them too', () => {
        const colors = `<svg xmlns="${SVG}"><g fill="red"/></svg>`;

        expect(read(buildDrawnFormula(`<svg xmlns="${SVG}"/>`, colors)).getAttribute('data-formula-colors')).toBe(colors);
    });

    it('a colour the book gives the whole formula goes with it', () => {
        expect(read(buildDrawnFormula(), 'rgb(0, 128, 0)').getAttribute('style')).toBe('color: rgb(0, 128, 0);');
    });

    it('a variable written with spaces around it is read the same', () => {
        const formula = buildDrawnFormula(`<svg xmlns="${SVG}"/>`);
        const readValue = formula.style.getPropertyValue.bind(formula.style);
        jest.spyOn(formula.style, 'getPropertyValue').mockImplementation((name) => ` ${readValue(name)} `);

        expect(read(formula).getAttribute('data-formula-image')).toBe(`<svg xmlns="${SVG}"/>`);
    });

    it('a drawing inside the drawing becomes a group that draws and cuts off the same', () => {
        const image = parseImage(read(buildDrawnFormula(`<svg xmlns="${SVG}"><g>`
            + '<svg x="10" y="-20" width="30" height="80" viewBox="1 2 15 160"><path d="M1"/><path d="M2"/></svg>'
            + '<svg width="5" height="6" viewBox="0 0 5 6"/><path d="M3"/></g></svg>')));

        expect(image.querySelector('svg')).toBeNull();
        const [first, second] = Array.from(image.querySelectorAll('g > g'));
        expect(first.getAttribute('transform')).toBe('translate(10,-20) scale(2,0.5) translate(-1,-2)');
        expect(Array.from(first.children, (path) => path.getAttribute('d'))).toEqual(['M1', 'M2']);
        expect(second.getAttribute('transform')).toBe('translate(0,0) scale(1,1) translate(0,0)');
        expect(image.querySelector('g')!.lastElementChild!.getAttribute('d')).toBe('M3');

        const clips = [first, second].map((group) => image.querySelector(group.getAttribute('clip-path')!.slice(4, -1))!);
        expect(clips.map(({ localName, namespaceURI }) => [localName, namespaceURI]))
            .toEqual([['clipPath', SVG], ['clipPath', SVG]]);
        expect(clips[0].innerHTML).toBe(`<rect xmlns="${SVG}" x="1" y="2" width="15" height="160"/>`);
        expect(clips[1].innerHTML).toBe(`<rect xmlns="${SVG}" x="0" y="0" width="5" height="6"/>`);
    });

    it('a drawing in one inside the drawing is found as well', () => {
        const image = parseImage(read(buildDrawnFormula(`<svg xmlns="${SVG}">`
            + '<svg width="1" height="1" viewBox="0 0 1 1"><svg width="1" height="1" viewBox="0 0 1 1"><path d="M1"/></svg></svg></svg>')));

        expect(image.querySelector('svg')).toBeNull();
        expect(image.querySelector('g > g > path')).not.toBeNull();
    });
});
