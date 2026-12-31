import { WideContentMarkupDataSource } from '@src/features/wide-content/data/data_sources/WideContentMarkupDataSource';
import { WideContentFormulaDataSource } from '@src/features/wide-content/data/data_sources/WideContentFormulaDataSource';
import { buildDrawnFormula, mockFormulaStyle } from '../../../../support/BuildDrawnFormula';
import { FakeFoliateBlobDataSource } from '../../../../support/FakeFoliateBlobDataSource';

/**
 * `WideContentMarkupDataSource`: the HTML a table is handed to the host as.
 *
 * Techniques: equivalence partitioning (each kind of element), decision table
 * (bold and italic against what HTML has by itself), error guessing (a picture
 * that is gone, a formula).
 */
describe('WideContentMarkupDataSource', () => {
    let blobs: FakeFoliateBlobDataSource;
    let dataSource: WideContentMarkupDataSource;

    /** The HTML of a table with [rows] in it, drawn at half its size. */
    function readAsync(rows: string, attributes = ''): Promise<string | null> {
        document.body.innerHTML = `<table ${attributes}><tbody>${rows}</tbody></table>`;
        return dataSource.readMarkupAsync(document.querySelector('table')!, 0.5);
    }

    /** The HTML of a table of one cell that holds [content]. */
    async function readCellAsync(content: string): Promise<string> {
        const markup = await readAsync(`<tr><td>${content}</td></tr>`);
        return /<td>(.*)<\/td>/s.exec(markup!)![1];
    }

    beforeEach(() => {
        blobs = new FakeFoliateBlobDataSource();
        dataSource = new WideContentMarkupDataSource(blobs, new WideContentFormulaDataSource());
    });

    afterEach(() => {
        jest.restoreAllMocks();
        document.body.replaceChildren();
    });

    it('what a table is made of comes out as it is, without the book\'s attributes and styles', async () => {
        document.body.innerHTML = '<table class="x" id="t" border="1" style="width: 900px">'
            + '<caption lang="en">Title</caption><thead><tr><th>H</th></tr></thead>'
            + '<tbody><tr><td onclick="run()">a<br>b<hr><p>c</p><ul><li>d</li></ul><ol><li>e</li></ol>'
            + '<ruby>f<rp>(</rp><rt>g</rt><rp>)</rp></ruby></td></tr></tbody>'
            + '<tfoot><tr><td>z</td></tr></tfoot></table>';
        // jsdom has no bold for `th`, and takes `rp` for hidden as browsers do.
        document.querySelector('th')!.style.fontWeight = '700';

        const markup = await dataSource.readMarkupAsync(document.querySelector('table')!, 1);

        expect(markup).toBe('<table>'
            + '<caption>Title</caption><thead><tr><th>H</th></tr></thead>'
            + '<tbody><tr><td>a<br>b<hr><p>c</p><ul><li>d</li></ul><ol><li>e</li></ol>'
            + '<ruby>f<rt>g</rt></ruby></td></tr></tbody>'
            + '<tfoot><tr><td>z</td></tr></tfoot></table>');
    });

    it('merged cells stay merged', async () => {
        expect(await readAsync('<tr><td colspan="2" rowspan="3" width="9">a</td></tr>'))
            .toContain('<td colspan="2" rowspan="3">a</td>');
    });

    it('a link comes out as plain text, and any other element as a span or a block', async () => {
        expect(await readCellAsync('<a href="b.xhtml" style="display: inline">go</a>'
            + '<div>block</div><code style="display: inline-block">code</code>'))
            .toBe('<span>go</span><div>block</div><span>code</span>');
    });

    it('raised and lowered text is told by how it is drawn, not by its element', async () => {
        expect(await readCellAsync('x<span style="vertical-align: super">2</span>'
            + '<span style="vertical-align: sub">i</span>')).toBe('x<sup>2</sup><sub>i</sub>');
    });

    it('raised and lowered text stays so where the book moves it another way', async () => {
        expect(await readCellAsync('x<sup style="vertical-align: baseline; position: relative; top: -.5em">2</sup>'
            + '<sub style="vertical-align: baseline">i</sub>')).toBe('x<sup>2</sup><sub>i</sub>');
    });

    it('a listing keeps its line breaks, said once where it starts', async () => {
        expect(await readCellAsync('<pre style="white-space: pre-wrap">a\n  <b style="white-space: pre">b</b></pre>'))
            .toBe('<div style="white-space: pre;">a\n  <div>b</div></div>');
    });

    it('a table whose text all keeps its line breaks says so itself', async () => {
        document.body.innerHTML = '<table style="white-space: pre"><tbody><tr><td>a\n b</td></tr></tbody></table>';

        const markup = await dataSource.readMarkupAsync(document.querySelector('table')!, 1);

        expect(markup).toContain('<table style="white-space: pre;">');
    });

    it('an element of another kind is only its text and pictures: nothing it could load comes along', async () => {
        document.body.innerHTML = '<table><tbody><tr><td></td></tr></tbody></table>';
        const foreign = document.createElementNS('urn:x', 'img');
        foreign.setAttribute('src', 'https://example.org/a.png');
        foreign.append('text', document.createElement('iframe'));
        // jsdom can't work out a style in an element of an unknown kind.
        jest.spyOn(window, 'getComputedStyle')
            .mockReturnValue(window.getComputedStyle(document.body));
        document.querySelector('td')!.append(foreign);

        const markup = await dataSource.readMarkupAsync(document.querySelector('table')!, 1);

        expect(markup).toMatch(/<td><(span|div)>text<(span|div)><\/\2><\/\1><\/td>/);
    });

    it('a drawing comes out without a page inside it', async () => {
        expect(await readCellAsync('<svg><foreignObject><iframe src="https://example.org"></iframe></foreignObject>'
            + '<path></path></svg>')).toBe('<svg><path></path></svg>');
    });

    describe('a formula', () => {
        /** The HTML of a table with [formula] in its one cell. */
        function readTableWithAsync(formula: Element): Promise<string | null> {
            document.body.innerHTML = '<table><tbody><tr><td>x = </td></tr></tbody></table>';
            document.querySelector('td')!.append(formula);
            return dataSource.readMarkupAsync(document.querySelector('table')!, 0.5);
        }

        it('comes out as its drawing, by itself and in a cell', async () => {
            const formula = buildDrawnFormula();
            mockFormulaStyle(formula, window.getComputedStyle(document.body).color);

            const inTable = await readTableWithAsync(formula);
            const markup = await dataSource.readMarkupAsync(formula, 0.5);

            expect(markup).toMatch(/^<span data-formula-width="12.5".*><\/span>$/);
            expect(inTable).toBe(`<table><tbody><tr><td>x = ${markup}</td></tr></tbody></table>`);
        });

        it('that couldn\'t be drawn can\'t be read, and neither can the table it is in', async () => {
            const formula = buildDrawnFormula();
            formula.classList.add('reader-formula-failed');
            mockFormulaStyle(formula, '');

            expect(await readTableWithAsync(formula)).toBeNull();
            expect(await dataSource.readMarkupAsync(formula, 0.5)).toBeNull();
        });

        it.each(['', ' '])('with nothing in it (%j) keeps no table from being read', async (text) => {
            const formula = document.createElementNS('http://www.w3.org/1998/Math/MathML', 'math');
            formula.append(text);
            // jsdom can't work out a style in a formula.
            jest.spyOn(window, 'getComputedStyle')
                .mockReturnValue(window.getComputedStyle(document.body));

            expect(await readTableWithAsync(formula)).toMatch(/<td>x = <(span|div)>\s?<\/\1><\/td>/);
        });
    });

    it('text the book hides is left out, and so is a comment', async () => {
        expect(await readCellAsync('a<span style="display: none">hidden</span><!-- note -->b')).toBe('ab');
    });

    it('bold and italic are written where they start and where they stop', async () => {
        expect(await readCellAsync(
            '<div style="font-weight: 600">b<div style="font-weight: 700; font-style: italic">bi'
            + '<div style="font-weight: 599; font-style: normal">plain</div>'
            + '<div style="font-weight: 700; font-style: oblique">still</div></div></div>',
        )).toBe('<div style="font-weight: bold;">b<div style="font-style: italic;">bi'
            + '<div style="font-weight: normal; font-style: normal;">plain</div>'
            + '<div>still</div></div></div>');
    });

    it('a heading cell the book draws light says so, as HTML would have it bold', async () => {
        expect(await readAsync('<tr><th style="font-weight: 400">H</th></tr>'))
            .toContain('<th style="font-weight: normal;">H</th>');
    });

    it('bold and italic of the whole table, or of the text around it, are on the table', async () => {
        document.body.style.fontWeight = '700';
        document.body.style.fontStyle = 'italic';
        try {
            document.body.innerHTML = '<table style="font-weight: 700; font-style: italic"></table>';

            expect(await dataSource.readMarkupAsync(document.querySelector('table')!, 1))
                .toBe('<table style="font-weight: bold; font-style: italic;"></table>');
        } finally {
            document.body.removeAttribute('style');
        }
    });

    it('a drawing comes out whole, without the size it was shrunk to', async () => {
        expect(await readCellAsync('<svg viewBox="0 0 1 1" style="font-size: 5px"><path d="M0 0"></path></svg>'))
            .toBe('<svg viewBox="0 0 1 1"><path d="M0 0"></path></svg>');
    });

    it.each([
        ['a formula', '<math><mi>x</mi></math>'],
        ['a drawing around a picture', '<svg><image href="blob:http://x/1"></image></svg>'],
    ])('a table that holds %s has no HTML', async (_name, content) => {
        expect(await readAsync(`<tr><td>${content}</td></tr>`)).toBeNull();
    });

    describe('a picture', () => {
        /** Reads a cell that holds one picture of [naturalWidth], drawn [drawnWidth] wide and half as high. */
        async function readPictureAsync(naturalWidth: number, drawnWidth: number): Promise<string> {
            jest.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(naturalWidth);
            jest.spyOn(HTMLImageElement.prototype, 'getBoundingClientRect')
                .mockReturnValue({ width: drawnWidth, height: drawnWidth / 2 } as DOMRect);
            return readCellAsync('<img src="blob:http://x/one" alt="A cat" class="c">');
        }

        beforeEach(() => {
            blobs.getMock.mockReturnValue(new Blob(['png'], { type: 'image/png' }));
        });

        it('carries its bytes and its text, at the size it has in the unshrunk table', async () => {
            expect(await readPictureAsync(500, 60.2))
                .toBe('<img alt="A cat" width="120" height="60" src="data:image/png;base64,cG5n">');
            expect(blobs.getMock.mock.calls).toEqual([['blob:http://x/one']]);
        });

        it('is never wider than it is', async () => {
            expect(await readPictureAsync(100, 60)).toContain('width="100" height="50"');
        });

        it('is read from the file the browser picked, where there were several', async () => {
            jest.spyOn(HTMLImageElement.prototype, 'currentSrc', 'get').mockReturnValue('blob:http://x/large');

            await readPictureAsync(100, 50);

            expect(blobs.getMock.mock.calls).toEqual([['blob:http://x/large']]);
        });

        it('is left out when its bytes are gone, and the rest of the cell stays', async () => {
            jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            blobs.getMock.mockReturnValue(undefined);

            expect(await readCellAsync('a<img src="blob:http://x/one">b')).toBe('ab');
        });
    });
});
