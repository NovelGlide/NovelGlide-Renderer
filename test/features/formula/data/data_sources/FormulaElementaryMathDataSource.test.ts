import { FormulaElementaryMathDataSource } from '@src/features/formula/data/data_sources/FormulaElementaryMathDataSource';

const MATHML = 'http://www.w3.org/1998/Math/MathML';
const LINE = '\u203e';

describe('FormulaElementaryMathDataSource', () => {
    const dataSource = new FormulaElementaryMathDataSource();

    function rewrite(content: string): Element {
        const root = new DOMParser()
            .parseFromString(`<math xmlns="${MATHML}">${content}</math>`, 'application/xml').documentElement;
        dataSource.writeAsTables(root);
        return root;
    }

    /** The rows of [table], a character per cell: `_` for a line, `.` for an empty cell. */
    function readRows(table: Element): string[] {
        return Array.from(table.children).map((row) => Array.from(row.children)
            .map((cell) => (cell.textContent === LINE ? '_' : cell.textContent || '~')).join('|'));
    }

    function rewriteRows(content: string): string[] {
        return readRows(rewrite(content).querySelector('mtable')!);
    }

    it('a sum: a column per digit, lined up on the right, and a line across the table', () => {
        expect(rewriteRows(
            '<mstack><mn>424</mn><msrow><mo>+</mo><mn>33</mn></msrow><msline/><mn> 457 </mn></mstack>',
        )).toEqual(['~|4|2|4', '+|~|3|3', '_|_|_|_', '~|4|5|7']);
    });

    it('numbers with a decimal point line up on it, the character the stack names', () => {
        expect(rewriteRows('<mstack><mn>12.5</mn><mn>3</mn><mn>0.25</mn></mstack>'))
            .toEqual(['1|2|.|5', '~|3', '~|0|.|2|5']);
        expect(rewriteRows('<mstack><mn>1.2</mn><mn>.5</mn></mstack>')).toEqual(['1|.|2', '~|.|5']);
        expect(rewriteRows('<mstack decimalpoint=","><mn>1,5</mn><mn>12</mn></mstack>'))
            .toEqual(['~|1|,|5', '1|2']);
    });

    it.each([
        ['left', ['1|2|3', '4']],
        ['center', ['1|2|3', '~|4']],
        ['right', ['1|2|3', '~|~|4']],
        ['unknown', ['1|2|3', '~|~|4']],
    ])('stackalign="%s"', (align, rows) => {
        expect(rewriteRows(`<mstack stackalign="${align}"><mn>123</mn><mn>4</mn></mstack>`)).toEqual(rows);
    });

    it('stackalign="right" lines up the last digits, past the decimal point', () => {
        expect(rewriteRows('<mstack stackalign="right"><mn>1.25</mn><mn>3</mn></mstack>'))
            .toEqual(['1|.|2|5', '~|~|~|3']);
    });

    it('a product: position and shift move rows to the left', () => {
        expect(rewriteRows(
            '<mstack><msgroup shift="1"><mn>123</mn><mn>246</mn></msgroup><msrow position="1"><mn>7</mn></msrow>'
            + '<msgroup position="2"><mn>8</mn><msline length="2"/></msgroup></mstack>',
        )).toEqual(['~|1|2|3', '2|4|6', '~|~|7', '~|8', '_|_']);
    });

    it('an operator stands one column to the left of the widest number it works on', () => {
        expect(rewriteRows(
            '<mstack><mn>123.4</mn><msrow><mo>−</mo><mn>5.67</mn></msrow><msline/><mn>117.73</mn></mstack>',
        )).toEqual(['~|1|2|3|.|4', '−|~|~|5|.|6|7', '_|_|_|_|~|_|_', '~|1|1|7|.|7|3']);
        expect(rewriteRows('<mstack><mn>8</mn><msrow><mo>+</mo><mn>11</mn></msrow></mstack>')).toEqual(['~|~|8', '+|1|1']);
        expect(rewriteRows('<mstack><mn>99</mn><mscarries><mn>1</mn><none/></mscarries><msrow><mo>+</mo><mn>1</mn></msrow>'
            + '<msrow><mo>+</mo><mn>234</mn></msrow></mstack>'))
            .toEqual(['~|~|9|9', '~|~|1|~', '+|~|~|1', '+|2|3|4']);
    });

    it('only the numbers up to the next line count, not the result or a sum above', () => {
        expect(rewriteRows(
            '<mstack><mn>12345</mn><msline/><mn>12</mn><msrow><mo>×</mo><mn>9</mn></msrow><msline/><mn>108</mn></mstack>',
        )).toEqual(['1|2|3|4|5', '_|_|_|_|_', '~|~|~|1|2', '~|~|×|~|9', '_|_|_|_|_', '~|~|1|0|8']);
    });

    it('a line is widened for the operator above it, not for one below', () => {
        expect(rewriteRows(
            '<mstack><mn>1</mn><msline length="2"/><mn>123</mn><msrow><mo>+</mo><mn>4</mn></msrow><msline/></mstack>',
        )).toEqual(['~|~|~|1', '~|~|_|_', '~|1|2|3', '+|~|~|4', '_|_|_|_']);
    });

    it('carries count for no number, and part no operator from what it works on', () => {
        expect(rewriteRows(
            '<mstack><mn>99</mn><mscarries><mn>1</mn><none/><none/></mscarries><msrow><mo>+</mo><mn>1</mn></msrow></mstack>',
        )).toEqual(['~|9|9', '1|~|~', '+|~|1']);
        // Under a line, carries or not, a sign is the number's own.
        expect(rewriteRows(
            '<mstack><mn>5</mn><msline/><mscarries><mn>1</mn></mscarries><msrow><mo>−</mo><mn>7</mn></msrow><mn>123</mn></mstack>',
        )).toEqual(['~|~|5', '_|_|_', '~|~|1', '~|−|7', '1|2|3']);
    });

    it('a row with nothing in it, or nothing after its operator, is no number', () => {
        expect(rewriteRows('<mstack><mn>12</mn><msrow position="1"/><msrow><none/><mn>3</mn></msrow><msrow><mo>+</mo><mn>4</mn></msrow></mstack>'))
            .toEqual(['~|1|2', '~|~', '~|~|3', '+|~|4']);
        expect(rewriteRows('<mstack><mn>12</mn><msrow><mo>+</mo><none/></msrow></mstack>')).toEqual(['~|1|2', '+|~|~']);
    });

    it('a line of a set length that reached the operator still does, and a shorter one keeps its length', () => {
        const buildSum = (length: number) => '<mstack><mn>424</mn><msrow><mo>+</mo><mn>33</mn></msrow>'
            + `<msline length="${length}"/><mn>457</mn></mstack>`;

        expect(rewriteRows(buildSum(3))[2]).toBe('_|_|_|_');
        expect(rewriteRows(buildSum(2))[2]).toBe('~|~|_|_');
    });

    it('a line already past the operator is not made longer', () => {
        expect(rewriteRows(
            '<mstack><mn>99</mn><msrow><mo>+</mo><mn>234</mn></msrow><msrow><mo>+</mo><mn>1</mn></msrow>'
            + '<msline length="4"/><mn>334</mn></mstack>',
        )).toEqual(['~|~|9|9', '+|2|3|4', '+|~|~|1', '_|_|_|_', '~|3|3|4']);
    });

    it('none is an empty column, which counts for no number after an operator', () => {
        expect(rewriteRows('<mstack><msrow><mn>1</mn><none/><mn>2</mn></msrow><msline/></mstack>')[0]).toBe('1|~|2');
        expect(rewriteRows(
            '<mstack><mn>35</mn><msrow><mo>+</mo><none/><none/><mn>7</mn></msrow><msline length="4"/><mn>42</mn></mstack>',
        )).toEqual(['~|~|3|5', '~|+|~|7', '_|_|_|_', '~|~|4|2']);
        // The first row's sign is where the book puts it.
        expect(rewriteRows('<mstack><msrow><mo>−</mo><none/><mn>7</mn></msrow></mstack>')).toEqual(['−|~|7']);
    });

    it('a number of columns past any a page can show is cut', () => {
        expect(rewrite('<mstack><msline length="99999999"/></mstack>').querySelectorAll('mtd')).toHaveLength(200);
        expect(rewriteRows(
            '<mstack><msgroup position="150" shift="-900000"><mn>1</mn><mn>2</mn></msgroup><mn>3</mn></mstack>',
        ).map((row) => row.split('|').length)).toEqual([1, 201, 151]);
    });

    it('a sign stays next to its number: on the first row, under a line, inside a row and on its own', () => {
        expect(rewriteRows(
            '<mstack><msrow><mo>−</mo><mn>5</mn></msrow><msrow><mi>x</mi><mo>−</mo><mn>21</mn></msrow>'
            + '<msline/><msrow><mo>−</mo><mn>7</mn></msrow></mstack>',
        )).toEqual(['~|~|−|5', 'x|−|2|1', '_|_|_|_', '~|~|−|7']);
        expect(rewriteRows('<mstack stackalign="right"><mn>123</mn><mo>+</mo></mstack>')).toEqual(['1|2|3', '~|~|+']);
        expect(rewriteRows('<mstack stackalign="left"><mn>123</mn><msrow><mo>+</mo><mn>4</mn></msrow></mstack>'))
            .toEqual(['1|2|3', '+|4']);
    });

    it('what is no plain number takes one cell', () => {
        expect(rewriteRows('<mstack><mn><mi>12</mi></mn><mn>3</mn></mstack>')).toEqual(['12', '3']);
        expect(rewriteRows('<mstack><msrow><mi>ab</mi><mn>1</mn></msrow><mrow><mn>23</mn></mrow></mstack>'))
            .toEqual(['ab|1', '~|23']);
    });

    /** The attributes [names] of the one element [selector] finds in each of [cells]. */
    function readAttributes(cells: Element[], selector: string, names: string[]): (string | null)[][] {
        return cells.map((cell) => names.map((name) => cell.querySelector(selector)!.getAttribute(name)));
    }

    it('every digit has a column of one width, and a decimal point a narrower one', () => {
        const [row] = Array.from(rewrite('<mstack><mn>1.2</mn></mstack>').querySelector('mtable')!.children);

        expect(readAttributes(Array.from(row.children), 'mpadded', ['width']))
            .toEqual([['0.67em'], ['0.4em'], ['0.67em']]);
    });

    it('a line stretches over its columns, halfway between the rows it parts', () => {
        const table = rewrite('<mstack><mn>12</mn><mn>3</mn><msline/><mn>15</mn></mstack>').querySelector('mtable')!;
        const cells = Array.from(table.children[2].children);

        expect(table.getAttribute('rowspacing')).toBe('0.1em -0.25em -0.25em');
        expect(cells.map((cell) => cell.getAttribute('columnalign'))).toEqual(['left', 'left']);
        expect(readAttributes(cells, 'mo', ['stretchy', 'minsize'])).toEqual([['true', '0.67em'], ['true', '0.67em']]);
        expect(readAttributes(cells, 'mpadded', ['voffset'])).toEqual([['-0.32em'], ['-0.32em']]);
    });

    it('the part of a line over a decimal point is drawn with the one before it', () => {
        const readSizes = (content: string) => Array.from(rewrite(content).querySelectorAll('mo[stretchy]'))
            .map((line) => line.getAttribute('minsize'));

        expect(readSizes('<mstack><mn>1.2</mn><msline/></mstack>')).toEqual(['1.07em', '0.67em']);
        // A shorter row, or one with nothing there, changes nothing.
        expect(readSizes('<mstack><mn>1.2</mn><mn>.5</mn><mn>3</mn><msline/></mstack>')).toEqual(['1.07em', '0.67em']);
        // Not where the line ends or starts at the point, nor past every number.
        expect(readSizes('<mstack><mn>1.2</mn><msline length="1"/></mstack>')).toEqual(['0.67em']);
        expect(readSizes('<mstack><mn>1.2</mn><msline length="1" position="-1"/></mstack>')).toEqual(['0.67em']);
        expect(readSizes('<mstack><mn>1</mn><msline length="3"/></mstack>')).toEqual(['0.67em', '0.67em', '0.67em']);
        // Nor in a column that holds digits and points.
        expect(readSizes('<mstack stackalign="right"><mn>1.2</mn><mn>345</mn><msline/></mstack>')).toEqual(['0.67em', '0.67em', '0.67em']);
        // After a column of another width, or none, it keeps its own part.
        expect(readSizes('<mstack><msrow><mi>x</mi><mn>.2</mn></msrow><msline/></mstack>')).toEqual(['0.67em', '0.67em', '0.67em']);
        expect(readSizes('<mstack><mn>.2</mn><msline/></mstack>')).toEqual(['0.67em', '0.67em']);
    });

    it('the line of a division covers a dividend with a decimal point, and no more', () => {
        const buildRows = (style: string) => rewriteRows(
            `<mlongdiv longdivstyle="${style}"><mn>3</mn><mn>1.4</mn><mn>4.25</mn></mlongdiv>`,
        );

        // The part over the point is drawn with the one before it.
        expect(buildRows('lefttop')).toEqual(['~|~|1|.|4', '~|_|_|~|_|_', '3|)|4|.|2|5']);
        expect(buildRows('stackedleftlinetop')).toEqual(['~|1|.|4', '~|_|~|_|_', '3|4|.|2|5']);
        expect(buildRows('righttop')).toEqual(['1|.|4', '_|~|_|_', '4|.|2|5|3|~|~']);
    });

    /** [element] as markup, without the namespace its parts repeat. */
    function write(element: Element): string {
        return element.outerHTML.split(` xmlns="${MATHML}"`).join('');
    }

    it('a digit, a point and a line as MathJax gets them', () => {
        const table = rewrite('<mstack><mn>.5</mn><msline length="1" position="-2"/></mstack>').firstElementChild!;

        expect(table.namespaceURI).toBe(MATHML);
        expect(write(table)).toBe(
            '<mtable columnspacing="0" rowspacing="-0.25em" align="axis"><mtr>'
            + '<mtd><mpadded width="0.4em" lspace="0.06em"><mn>.</mn></mpadded></mtd>'
            + '<mtd><mpadded width="0.67em" lspace="0.085em"><mn>5</mn></mpadded></mtd></mtr>'
            + '<mtr><mtd/><mtd columnalign="left"><mpadded width="0.4em" lspace="0em" voffset="-0.32em">'
            + `<mo stretchy="true" minsize="0.67em" lspace="0" rspace="0">${LINE}</mo></mpadded></mtd></mtr></mtable>`,
        );
    });

    it.each([
        ['left/\\right', '<mpadded width="0.4em" lspace="-0.05em"><mo>\\</mo></mpadded>'],
        ['righttop', '<mpadded width="0.4em" lspace="0em"><menclose notation="left bottom"><mrow><mn>3</mn></mrow></menclose></mpadded>'
            + '</mtd><mtd><mspace width="0.5em"/></mtd><mtd><mspace width="0.5em"/></mtd></mtr>'],
        ['stackedleftlinetop', '<mtd><menclose notation="bottom right"><mrow><mn>3</mn></mrow></menclose></mtd>'],
        ['stackedrightright', '<mspace width="0.2em"/>'],
    ])('longdivstyle="%s" draws the mark between the divisor and the rest', (style, mark) => {
        const root = rewrite(`<mlongdiv longdivstyle="${style}"><mn>3</mn><mn>4</mn><mn>12</mn></mlongdiv>`);

        expect(write(root.firstElementChild!)).toContain(mark);
    });

    it('white space in a dividend is no column, and a table in its working keeps its own place', () => {
        expect(rewriteRows('<mlongdiv><mn>3</mn><mn>4</mn><mn> 1 2 </mn></mlongdiv>'))
            .toEqual(['~|~|~|4', '~|_|_|_', '3|)|1|2']);
        const root = rewrite('<mlongdiv longdivstyle="stackedleftleft"><mn>3</mn><mn>4</mn><mn>12</mn>'
            + '<mrow><mstack><mn>1</mn></mstack></mrow></mlongdiv>');

        expect(root.querySelector('mtable mtable')!.getAttribute('align')).toBe('axis');
    });

    it('the line of a division lies on the dividend, and starts at the top of the bracket', () => {
        const table = rewrite('<mlongdiv><mn>3</mn><mn>4</mn><mn>12</mn></mlongdiv>').querySelector('mtable')!;
        const [, line, dividend] = Array.from(table.children);

        expect(table.getAttribute('rowspacing')).toBe('-0.5em -0.16em');
        expect(readAttributes([line.children[1]], 'mpadded', ['voffset'])).toEqual([['-0.71em']]);
        expect(readAttributes([dividend.children[1]], 'mpadded', ['width', 'lspace'])).toEqual([['0.5em', '-0.06em']]);
    });

    describe('carries', () => {
        function buildStack(carries: string): string {
            return `<mstack>${carries}<mn>327</mn><mn>156</mn></mstack>`;
        }

        it('stand in a small row over the digits', () => {
            const table = rewrite(buildStack('<mscarries><mn>12</mn><none/></mscarries>')).querySelector('mtable')!;

            expect(readRows(table)).toEqual(['~|12|~', '3|2|7', '1|5|6']);
            expect(table.querySelector('mstyle')!.getAttribute('mathsize')).toBe('60%');
        });

        it('take the size the book gives them', () => {
            const root = rewrite(buildStack('<mscarries scriptsizemultiplier="0.5"><mscarry><mn>1</mn></mscarry></mscarries>'));

            expect(root.querySelector('mstyle')!.getAttribute('mathsize')).toBe('50%');
            expect(root.querySelector('mstyle')!.innerHTML).toBe(`<mn xmlns="${MATHML}">1</mn>`);
        });

        it('cross out the digit under them, each as it says, and an empty one takes no row', () => {
            const root = rewrite(buildStack(
                '<mscarries crossout="updiagonalstrike"><none/><mscarry crossout="none"><none/></mscarry>'
                + '<mscarry crossout="verticalstrike"/></mscarries>',
            ));

            expect(readRows(root.querySelector('mtable')!)).toEqual(['3|2|7', '1|5|6']);
            expect(Array.from(root.querySelectorAll('menclose'))
                .map((crossed) => [crossed.textContent, crossed.getAttribute('notation')]))
                .toEqual([['3', 'updiagonalstrike'], ['7', 'verticalstrike']]);
        });

        it('go with the digits under them, past other carries, where there is one', () => {
            const root = rewrite('<mstack><mn>11</mn><mscarries crossout="updiagonalstrike"><none/><none/><none/></mscarries>'
                + '<mscarries><none/><mn>9</mn></mscarries><mn>22</mn></mstack>');

            expect(Array.from(root.querySelectorAll('menclose')).map((crossed) => write(crossed))).toEqual([
                '<menclose notation="updiagonalstrike" data-padding="0"><mpadded width="0.67em" lspace="0.085em"><mn>2</mn></mpadded></menclose>',
                '<menclose notation="updiagonalstrike" data-padding="0"><mpadded width="0.67em" lspace="0.085em"><mn>2</mn></mpadded></menclose>',
            ]);
            expect(write(root.querySelector('mstyle')!)).toBe('<mstyle mathsize="60%"><mn>9</mn></mstyle>');
        });

        it('an empty one beside a digit leaves it as it is', () => {
            const root = rewrite(buildStack('<mscarries location="e"><none/><mn>9</mn></mscarries>'));

            expect(root.querySelectorAll('mpadded[width="0"]')).toHaveLength(1);
        });

        it('location="s" puts them in a row under the digits', () => {
            expect(rewriteRows(buildStack('<mscarries location="s"><mn>9</mn><none/></mscarries>')))
                .toEqual(['3|2|7', '~|9|~', '1|5|6']);
        });

        it.each([
            ['nw', 'mmultiscripts', ['mrow', 'mprescripts', 'none', 'mpadded']],
            ['sw', 'mmultiscripts', ['mrow', 'mprescripts', 'mpadded', 'none']],
            ['ne', 'mmultiscripts', ['mrow', 'none', 'mpadded']],
            ['se', 'mmultiscripts', ['mrow', 'mpadded', 'none']],
            ['w', 'mtd', ['mpadded', 'mrow']],
            ['e', 'mtd', ['mrow', 'mpadded']],
        ])('location="%s" puts them beside the digit, with no width of their own', (location, parent, children) => {
            const root = rewrite(buildStack(`<mscarries location="${location}"><mn>9</mn></mscarries>`));
            const carry = root.querySelector('mpadded[width="0"]')!;

            expect(root.querySelector('mtable')!.childElementCount).toBe(2);
            expect(carry.textContent).toBe('9');
            expect(carry.getAttribute('width')).toBe('0');
            expect(carry.getAttribute('lspace')).toBe(location.includes('w') ? '-1width' : null);
            expect(carry.parentElement!.localName).toBe(parent);
            expect(Array.from(carry.parentElement!.children).map((child) => child.localName)).toEqual(children);
            expect(carry.parentElement!.querySelector('mrow')!.textContent).toBe('7');
        });

        it('one with no digit to go with keeps its row', () => {
            expect(rewriteRows('<mstack><mscarries location="nw"><mn>1</mn><mn>2</mn></mscarries><mn>7</mn></mstack>'))
                .toEqual(['1|~', '~|72']);
            expect(rewriteRows('<mstack><mn>7</mn><mscarries><mn>1</mn></mscarries></mstack>')).toEqual(['7', '1']);
        });
    });

    describe('a division', () => {
        function buildDivision(style: string | null): string {
            return `<mlongdiv${style === null ? '' : ` longdivstyle="${style}"`}><mn>12</mn><mn>43</mn><mn>516</mn>`
                + '<msgroup position="1"><mn>48</mn><msline length="2"/></msgroup><mn>36</mn></mlongdiv>';
        }

        const WORKING = ['4|8', '_|_', '~|3|6'];

        it.each([
            [null, ['~|~|~|4|3', '~|_|_|_|_', '12|)|5|1|6', ...WORKING.map((row) => `~|~|${row}`)]],
            ['lefttop', ['~|~|~|4|3', '~|_|_|_|_', '12|)|5|1|6', ...WORKING.map((row) => `~|~|${row}`)]],
            ['left)(right', ['12|)|5|1|6|(|4|3', ...WORKING.map((row) => `~|~|${row}`)]],
            ['left/\\right', ['12|/|5|1|6|\\|4|3', ...WORKING.map((row) => `~|~|${row}`)]],
            [':right=right', ['5|1|6|:|12|=|4|3', ...WORKING]],
            ['righttop', ['~|4|3', '_|_|_', '5|1|6|12|~|~|~', ...WORKING]],
            ['stackedleftlinetop', ['~|~|4|3', '~|_|_|_', '12|5|1|6', ...WORKING.map((row) => `~|${row}`)]],
        ])('%s: one table, with the working under the dividend', (style, rows) => {
            const root = rewrite(buildDivision(style));

            expect(root.firstElementChild!.localName).toBe('mtable');
            expect(readRows(root.firstElementChild!)).toEqual(rows);
        });

        it.each([
            ['stackedrightright', ['menclose right', 'mspace', 'mtable'], 'bottom'],
            ['mediumstackedrightright', ['mtable', 'menclose left'], 'bottom'],
            ['shortstackedrightright', ['mtable', 'mtable'], 'left bottom'],
            ['stackedleftleft', ['mtable', 'mspace', 'menclose left'], 'bottom'],
        ])('%s: the divisor over the quotient beside the working, their first rows level', (style, parts, notation) => {
            const row = rewrite(buildDivision(style)).firstElementChild!;
            const tables = Array.from(row.querySelectorAll('mtable'));
            const working = tables.find((table) => table.childElementCount > 2)!;
            const side = tables.find((table) => table !== working)!;

            expect(Array.from(row.children)
                .map((part) => [part.localName, part.getAttribute('notation')].filter(Boolean).join(' '))).toEqual(parts);
            expect(readRows(working)).toEqual(['5|1|6', ...WORKING]);
            expect(readRows(side)).toEqual(['12', '43']);
            expect(side.querySelector('menclose')!.getAttribute('notation')).toBe(notation);
            expect(tables.map((table) => table.getAttribute('align'))).toEqual(['baseline 1', 'baseline 1']);
        });

        it('an operator in the working stays next to its number', () => {
            expect(rewriteRows('<mlongdiv><mn>3</mn><mn>4</mn><mn>129</mn><mn>12</mn>'
                + '<msrow><mo>−</mo><mn>9</mn></msrow></mlongdiv>').slice(3)).toEqual(['~|~|~|1|2', '~|~|~|−|9']);
        });

        it('with a part missing stays as it is, for MathJax to refuse', () => {
            expect(rewrite('<mlongdiv><mn>1</mn><mn>2</mn></mlongdiv>').innerHTML)
                .toBe(`<mlongdiv xmlns="${MATHML}"><mn>1</mn><mn>2</mn></mlongdiv>`);
        });
    });

    it('a stack in a stack is a table in a cell', () => {
        const root = rewrite('<mstack><mrow><mstack><mn>12</mn></mstack></mrow><mn>3</mn></mstack>');

        expect(root.querySelector('mstack')).toBeNull();
        expect(readRows(root.querySelector('mtable mtable')!)).toEqual(['1|2']);
    });

    it('a group hands its colours and sizes to what it holds, where that has none', () => {
        const root = rewrite('<mstack><msgroup mathcolor="red" class="g"><mn>1</mn><msgroup mathsize="big"><mn mathcolor="blue">2</mn></msgroup></msgroup></mstack>');

        expect(Array.from(root.querySelectorAll('mn'))
            .map((digit) => ['mathcolor', 'mathsize', 'class'].map((name) => digit.getAttribute(name))))
            .toEqual([['red', null, null], ['blue', 'big', null]]);
    });

    it('colours and sizes stay on the digits, the rows and the table they were on', () => {
        const root = rewrite(
            '<mstack mathcolor="red" style="color: red" align="top"><mn mathcolor="blue">12</mn><msrow mathbackground="yellow"><mn>3</mn></msrow>'
            + '<msline mathcolor="green"/></mstack>',
        );
        const table = root.querySelector('mtable')!;
        const [digits, row, line] = Array.from(table.children);

        expect(table.getAttribute('mathcolor')).toBe('red');
        expect(table.getAttribute('style')).toBe('color: red');
        expect(table.getAttribute('align')).toBe('top');
        expect(digits.hasAttribute('mathcolor')).toBe(false);
        expect(Array.from(digits.querySelectorAll('mn')).map((digit) => digit.getAttribute('mathcolor'))).toEqual(['blue', 'blue']);
        expect(row.getAttribute('mathbackground')).toBe('yellow');
        expect(line.getAttribute('mathcolor')).toBe('green');
        expect(rewrite('<mstack><mn>1</mn></mstack>').querySelector('mtable')!.getAttribute('align')).toBe('axis');
    });
});
