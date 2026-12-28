import { FormulaNotationDataSource } from '@src/features/formula/data/data_sources/FormulaNotationDataSource';

const MATHML = 'http://www.w3.org/1998/Math/MathML';

describe('FormulaNotationDataSource', () => {
    function rewrite(content: string): string {
        const root = new DOMParser()
            .parseFromString(`<math xmlns="${MATHML}">${content}</math>`, 'application/xml').documentElement;
        new FormulaNotationDataSource().rewrite(root);
        return root.innerHTML.split(` xmlns="${MATHML}"`).join('');
    }

    it.each([
        ['the first child', '', 'a'],
        ['the child it selects', ' selection="2"', 'b'],
        ['the first child, for a selection it has not', ' selection="9"', 'a'],
    ])('maction shows %s', (_, selection, shown) => {
        expect(rewrite(`<maction actiontype="toggle"${selection}><mi>a</mi><mi>b</mi></maction>`))
            .toBe(`<mi>${shown}</mi>`);
    });

    it('maction in maction, and an empty one', () => {
        expect(rewrite('<maction><maction selection="2"><mi>a</mi><mi>b</mi></maction><mi>c</mi></maction><maction/>'))
            .toBe('<mi>b</mi>');
    });

    it.each(['MathML-Presentation', 'application/mathml-presentation+xml'])('semantics that leads with the meaning shows the form noted as %s', (encoding) => {
        const presentation = `<annotation-xml encoding="${encoding}"><mi>x</mi><mn>2</mn></annotation-xml>`;

        expect(rewrite(`<semantics><apply><ci>x</ci></apply>${presentation}</semantics>`))
            .toBe('<semantics><mrow><mi>x</mi><mn>2</mn></mrow></semantics>');
        expect(rewrite(`<semantics><mi>y</mi>${presentation}</semantics>`)).toBe('<semantics><mi>y</mi></semantics>');
    });

    it.each([
        'apply', 'bind', 'ci', 'cn', 'csymbol', 'cerror', 'piecewise', 'set', 'list', 'vector', 'matrix', 'interval', 'lambda',
    ])('%s says what a formula means', (name) => {
        expect(rewrite(
            `<semantics><${name}/><annotation-xml encoding="MathML-Presentation"><mi>x</mi></annotation-xml></semantics>`,
        )).toBe('<semantics><mrow><mi>x</mi></mrow></semantics>');
    });

    it('semantics with the meaning alone, or empty, stays for MathJax to refuse', () => {
        expect(rewrite('<semantics><ci>x</ci></semantics><semantics/>')).toBe('<semantics><ci>x</ci></semantics><semantics/>');
    });

    it('a table takes no share of the page\'s width', () => {
        expect(rewrite('<mtable width="100%"/><mtable width="5em"/>')).toBe('<mtable/><mtable width="5em"/>');
    });

    it('CDATA is plain text', () => {
        expect(rewrite('<![CDATA[a]]><mtext>b<![CDATA[<c>]]></mtext>')).toBe('a<mtext>b&lt;c&gt;</mtext>');
    });

    it('mglyph is its text', () => {
        expect(rewrite('<mi><mglyph src="a.png" alt="G"/></mi><mo><mglyph src="a.png"/></mo>')).toBe('<mi>G</mi><mo></mo>');
    });

    it('merror is what it holds', () => {
        expect(rewrite('<merror><mi>x</mi><mn>2</mn></merror>')).toBe('<mrow><mi>x</mi><mn>2</mn></mrow>');
    });

    it('labels are a column on the right, past the longest row', () => {
        expect(rewrite(
            '<mtable><mlabeledtr mathcolor="red"><mtd>(1)</mtd><mtd>a</mtd></mlabeledtr>'
            + '<mtr><mtd>b</mtd><mtd>c</mtd></mtr></mtable>',
        )).toBe(
            '<mtable><mtr mathcolor="red"><mtd>a</mtd><mtd/><mtd>(1)</mtd></mtr>'
            + '<mtr><mtd>b</mtd><mtd>c</mtd><mtd/></mtr></mtable>',
        );
    });

    it.each(['left', 'leftoverlap'])('labels are a column on the left for side="%s"', (side) => {
        expect(rewrite(
            `<mtable side="${side}"><mlabeledtr><mtd>(1)</mtd><mtd>a</mtd></mlabeledtr><mtr><mtd>b</mtd></mtr></mtable>`,
        )).toBe(
            `<mtable side="${side}"><mtr><mtd>(1)</mtd><mtd>a</mtd></mtr><mtr><mtd/><mtd>b</mtd></mtr></mtable>`,
        );
    });

    it('the longest row may be one with a label, and side="right" is the right', () => {
        expect(rewrite(
            '<mtable side="right"><mlabeledtr><mtd>(1)</mtd><mtd>a</mtd><mtd>b</mtd></mlabeledtr><mtr><mtd>c</mtd></mtr></mtable>',
        )).toBe(
            '<mtable side="right"><mtr><mtd>a</mtd><mtd>b</mtd><mtd>(1)</mtd></mtr>'
            + '<mtr><mtd>c</mtd><mtd/><mtd/></mtr></mtable>',
        );
    });

    it('a table with no label stays as it is', () => {
        const table = '<mtable><mtr><mtd>a</mtd></mtr><mtr><mtd>b</mtd><mtd>c</mtd></mtr></mtable>';

        expect(rewrite(table)).toBe(table);
    });
});
