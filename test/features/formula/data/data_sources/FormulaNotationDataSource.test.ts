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

    describe('a formula that is one table', () => {
        const SPACE = '<mspace width="2em"/>';

        it('loses the blank columns at its end, and the space after its last one', () => {
            const row = (name: string): string => (
                `<mtr><mtd><mi>${name}</mi></mtd><mtd columnalign="left"><mn>1</mn>${SPACE}${SPACE}</mtd><mtd/><mtd><mrow>${SPACE}</mrow> </mtd></mtr>`
            );

            expect(rewrite(`<mstyle><mtable>${row('a')}${row('b')}</mtable></mstyle>`)).toBe(
                '<mstyle><mtable>'
                + '<mtr><mtd><mi>a</mi></mtd><mtd columnalign="left"><mn>1</mn></mtd></mtr>'
                + '<mtr><mtd><mi>b</mi></mtd><mtd columnalign="left"><mn>1</mn></mtd></mtr>'
                + '</mtable></mstyle>',
            );
        });

        it.each(['mrow', 'mstyle', 'semantics'])('loses them inside %s too', (wrapper) => {
            expect(rewrite(`<${wrapper}><mtable><mtr><mtd><mi>a</mi></mtd><mtd><mstyle>${SPACE}</mstyle></mtd></mtr></mtable></${wrapper}>`))
                .toBe(`<${wrapper}><mtable><mtr><mtd><mi>a</mi></mtd></mtr></mtable></${wrapper}>`);
        });

        it('keeps a column that shows something in any row, and the blank ones before it', () => {
            expect(rewrite('<mtable><mtr><mtd><mi>a</mi></mtd><mtd/><mtd/></mtr><mtr><mtd/><mtd/><mtd><mtext>(1)</mtext></mtd><mtd/></mtr><mtr><mtd/></mtr></mtable>'))
                .toBe('<mtable><mtr><mtd><mi>a</mi></mtd><mtd/><mtd/></mtr><mtr><mtd/><mtd/><mtd><mtext>(1)</mtext></mtd></mtr><mtr><mtd/></mtr></mtable>');
        });

        it.each([
            ['<mtable columnalign="left">', '<mtr><mtd>', ''],
            ['<mtable columnalign="left">', '<mtr><mtd columnalign="right">', SPACE],
            ['<mtable>', '<mtr><mtd>', SPACE],
        ])('%s%s of several rows ends in "%s"', (table, start, end) => {
            const rows = `${start}<mi>a</mi>`;

            expect(rewrite(`${table}${rows}${SPACE}</mtd></mtr>${rows}${SPACE}</mtd></mtr></mtable>`))
                .toBe(`${table}${rows}${end}</mtd></mtr>${rows}${end}</mtd></mtr></mtable>`);
        });

        it('may end in a cell of nothing but space, or of text', () => {
            const row = (cell: string): string => `<mtr><mtd columnalign="left">${cell}</mtd></mtr>`;

            expect(rewrite(`<mtable>${row('<mi>a</mi>')}${row(SPACE)}${row('b')}</mtable>`))
                .toBe(`<mtable>${row('<mi>a</mi>')}<mtr><mtd columnalign="left"/></mtr>${row('b')}</mtable>`);
        });

        it('of one row ends in no space, however it is set', () => {
            expect(rewrite(`<mtable><mtr><mtd>${SPACE}<mi>a</mi>${SPACE}</mtd></mtr></mtable>`))
                .toBe(`<mtable><mtr><mtd>${SPACE}<mi>a</mi></mtd></mtr></mtable>`);
        });

        it.each([
            ['frame="solid"', ''],
            ['columnlines="none solid"', ''],
            ['columnlines="dashed"', ''],
            ['mathbackground="red"', ''],
            ['style="background: red"', ''],
            ['', 'columnspan="2"'],
            ['', 'rowspan="2"'],
        ])('stays as it is where its blank parts show: %s %s', (table, cell) => {
            const content = `<mtable${table && ` ${table}`}><mtr><mtd${cell && ` ${cell}`}><mi>a</mi></mtd><mtd/></mtr></mtable>`;

            expect(rewrite(content)).toBe(content);
        });

        it.each([
            ['a table among other things', '<mi>A</mi><mo>=</mo><mtable><mtr><mtd><mi>a</mi></mtd><mtd/></mtr></mtable>'],
            ['a table before other things', '<mtable><mtr><mtd><mi>a</mi></mtd><mtd/></mtr></mtable><mo>=</mo>'],
            ['a table in brackets', '<mfenced><mtable><mtr><mtd><mi>a</mi></mtd><mtd/></mtr></mtable></mfenced>'],
            ['a root with nothing in it', '<mtable><mtr><mtd><msqrt/></mtd></mtr></mtable>'],
            ['an empty table', '<mtable/>'],
        ])('%s stays as it is', (_, content) => {
            expect(rewrite(content)).toBe(content);
        });

        it('that is blank all over is left with no columns', () => {
            expect(rewrite('<mtable frame="none" columnlines="none"><mtr><mtd/></mtr></mtable>'))
                .toBe('<mtable frame="none" columnlines="none"><mtr/></mtable>');
        });
    });
});
