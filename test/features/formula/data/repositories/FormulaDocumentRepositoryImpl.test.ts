import { FormulaElementaryMathDataSource } from '@src/features/formula/data/data_sources/FormulaElementaryMathDataSource';
import { FormulaNotationDataSource } from '@src/features/formula/data/data_sources/FormulaNotationDataSource';
import { FormulaDocumentRepositoryImpl } from '@src/features/formula/data/repositories/FormulaDocumentRepositoryImpl';
import { FormulaDrawingEntity } from '@src/features/formula/domain/entities/FormulaDrawingEntity';

const XHTML = 'application/xhtml+xml';
const MATHML = 'http://www.w3.org/1998/Math/MathML';

describe('FormulaDocumentRepositoryImpl', () => {
    const repository = new FormulaDocumentRepositoryImpl(
        new FormulaNotationDataSource(), new FormulaElementaryMathDataSource(),
    );

    function parse(body: string): Document {
        return repository.parseDocument(
            `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:m="${MATHML}"><body>${body}</body></html>`, XHTML,
        )!;
    }

    it('parses as the media type says, and text that is not well-formed is none', () => {
        expect(repository.parseDocument('<p>a<br>b', 'text/html')!.querySelector('br')).not.toBeNull();
        expect(repository.parseDocument('<p>a<br>b', XHTML)).toBeNull();
    });

    it('findFormulas: every math that holds something, and none of another namespace', () => {
        const doc = parse(
            `<math xmlns="${MATHML}" id="a"><mi>x</mi></math><math xmlns="${MATHML}"/><math xmlns="${MATHML}" id="space"><mspace/></math>`
            + `<math xmlns="${MATHML}"> </math><math xmlns="${MATHML}" id="text">1/2</math><math id="html"><i>x</i></math><m:math id="b"><m:mi>y</m:mi></m:math>`,
        );

        expect(repository.findFormulas(doc).map((formula) => formula.id)).toEqual(['a', 'space', 'text', 'b']);
    });

    // A WebKit section is read as HTML, which knows no prefixes (CLAUDE.md #17).
    it('a prefixed formula gets plain names, and keeps its attributes, its text and every place in the document', () => {
        const doc = parse(
            '前<m:math display="block" id="f" xml:lang="en"><m:mrow><m:mi mathvariant="bold">x</m:mi>'
            + `<m:mtext>a<i>b</i></m:mtext></m:mrow></m:math>後<m:math xmlns:m="${MATHML}"><m:mi>y</m:mi></m:math>`,
        );

        const [formula, second] = repository.findFormulas(doc);
        const html = new DOMParser().parseFromString(repository.serializeDocument(doc), 'text/html');

        expect(formula.outerHTML).toBe(
            `<math xmlns="${MATHML}" display="block" id="f" xml:lang="en"><mrow><mi mathvariant="bold">x</mi>`
            + '<mtext>a<i xmlns="http://www.w3.org/1999/xhtml">b</i></mtext></mrow></math>',
        );
        expect(second.getAttributeNames()).toEqual([]);
        expect(repository.serializeDocument(doc)).not.toContain('m:');
        expect(Array.from(doc.body.childNodes).map((node) => node.textContent)).toEqual(['前', 'xab', '後', 'y']);
        expect(html.getElementsByTagNameNS(MATHML, 'math')).toHaveLength(2);
    });

    it('only what has a prefix is written anew, and only that prefix goes', () => {
        const createElementNS = jest.spyOn(Document.prototype, 'createElementNS');
        const text = `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:e="urn:e"><body><p title="${MATHML}">a</p>`
            + `<math xmlns="${MATHML}"><mi>x</mi></math></body></html>`;

        expect(repository.serializeDocument(repository.parseDocument(text, XHTML)!)).toBe(text);
        expect(createElementNS).not.toHaveBeenCalled();
        createElementNS.mockRestore();
    });

    describe('readSource', () => {
        it('leaves out the size the page gives the formula, and has sums as tables', () => {
            const [formula] = repository.findFormulas(parse(
                `<math xmlns="${MATHML}" mathsize="big" dir="rtl"><mstack><mn>1</mn></mstack></math>`,
            ));
            const source = repository.readSource(formula);

            expect(source).toContain(`<math xmlns="${MATHML}" dir="rtl"><mtable`);
            expect(source).not.toContain('mstack');
        });

        it('leaves out annotations, HTML elements and ids, and leaves the formula as it is', () => {
            const doc = parse(
                `<math xmlns="${MATHML}" id="f"><semantics><mrow id="r"><mtext>if <b xmlns="http://www.w3.org/1999/xhtml"><i>x</i> y</b></mtext></mrow>`
                + '<annotation encoding="TeX">x^2</annotation><annotation-xml><mi>z</mi></annotation-xml>'
                + '</semantics></math>',
            );
            const [formula] = repository.findFormulas(doc);
            const before = formula.outerHTML;

            expect(repository.readSource(formula)).toBe(
                `<math xmlns="${MATHML}"><semantics><mrow><mtext>if x y</mtext></mrow></semantics></math>`,
            );
            expect(formula.outerHTML).toBe(before);
        });

        it('two formulas that differ only in ids have one source', () => {
            const doc = parse(
                `<math xmlns="${MATHML}" id="a"><mi id="b">x</mi></math><math xmlns="${MATHML}"><mi>x</mi></math>`,
            );

            const [first, second] = repository.findFormulas(doc).map((formula) => repository.readSource(formula));
            expect(first).toBe(second);
        });
    });

    it('applyDrawing changes only attributes, and keeps the book\'s own class and style', () => {
        const doc = parse(`<math xmlns="${MATHML}" class="book" style="color: red"><mi>x</mi></math>`);
        const [formula] = repository.findFormulas(doc);

        repository.applyDrawing(formula, new FormulaDrawingEntity('<svg a="1">#%</svg>', 2.5, 1.5, 0.25, null));

        const { style } = document.createElement('p');
        style.cssText = formula.getAttribute('style')!;
        expect(formula.getAttribute('class')).toBe('book reader-formula');
        expect(style.color).toBe('red');
        expect(style.getPropertyValue('--reader-formula-image'))
            .toBe('url("data:image/svg+xml,%3Csvg%20a%3D%221%22%3E%23%25%3C%2Fsvg%3E")');
        expect(style.getPropertyValue('--reader-formula-width')).toBe('2.5em');
        expect(style.getPropertyValue('--reader-formula-bleed')).toBe('0.2em');
        expect(style.getPropertyValue('--reader-formula-height')).toBe('1.5em');
        expect(style.getPropertyValue('--reader-formula-depth')).toBe('-0.25em');
        expect(formula.innerHTML).toBe(`<mi xmlns="${MATHML}">x</mi>`);
    });

    it('applyDrawing on a formula with no style sets only its own', () => {
        const [formula] = repository.findFormulas(parse(`<math xmlns="${MATHML}"><mi>x</mi></math>`));

        repository.applyDrawing(formula, new FormulaDrawingEntity('<svg/>', 1, 1, 0, null));

        expect(formula.getAttribute('style')).toMatch(/^; --reader-formula-image: /);
    });

    it('applyDrawing over a drawing keeps what others wrote in the style since', () => {
        const doc = parse(`<math xmlns="${MATHML}" style="color: red"><mi>x</mi></math>`);
        const [formula] = repository.findFormulas(doc);
        const drawing = new FormulaDrawingEntity('<svg/>', 1, 1, 0, '<svg/>');

        repository.applyDrawing(formula, drawing);
        const drawn = formula.getAttribute('style')!.slice('color: red'.length);
        formula.setAttribute('style', `color: red${drawn}; font-size: 9px !important;`);
        repository.applyDrawing(formula, drawing);

        expect(formula.getAttribute('style')).toBe(`color: red; font-size: 9px !important;${drawn}`);
    });

    it('applyDrawing replaces a drawing that starts the style, as a browser writes it', () => {
        const [formula] = repository.findFormulas(parse(`<math xmlns="${MATHML}"><mi>x</mi></math>`));
        const drawing = new FormulaDrawingEntity('<svg/>', 1, 1, 0, null);

        repository.applyDrawing(formula, drawing);
        const drawn = formula.getAttribute('style')!;
        formula.setAttribute('style', `${drawn.slice(2)};`);
        repository.applyDrawing(formula, drawing);

        expect(formula.getAttribute('style')).toBe(`;${drawn}`);
    });

    it('markFailed says so by a class, besides the book\'s own', () => {
        const [formula] = repository.findFormulas(parse(`<math xmlns="${MATHML}" class="book"><mi>x</mi></math>`));

        repository.markFailed(formula);

        expect(formula.getAttribute('class')).toBe('book reader-formula-failed');
    });

    it('applyDrawing on a formula with a drawing replaces it, colours and all', () => {
        const doc = parse(`<math xmlns="${MATHML}" style="color: red"><mi>x</mi></math>`);
        const [formula] = repository.findFormulas(doc);
        const plain = new FormulaDrawingEntity('<svg/>', 1, 1, 0, null);

        repository.applyDrawing(formula, plain);
        const before = formula.getAttribute('style');
        expect(before).toContain('--reader-formula-colors: none');
        repository.applyDrawing(formula, new FormulaDrawingEntity('<svg/>', 1, 1, 0, '<svg c=""/>'));
        expect(formula.getAttribute('style'))
            .toContain('--reader-formula-colors: url("data:image/svg+xml,%3Csvg%20c%3D%22%22%2F%3E")');
        repository.applyDrawing(formula, plain);
        expect(formula.getAttribute('style')).toBe(before);
        expect(formula.getAttribute('class')).toBe('reader-formula');
    });

    describe('a document in the reader', () => {
        /** jsdom has no computed style for MathML: [colors] by an element's class or id, else inherited. */
        function load(formulas: string, colors: Record<string, string> = {}): Element[] {
            document.body.innerHTML = formulas;
            jest.spyOn(window, 'getComputedStyle').mockImplementation((element) => ({
                color: colors[element.closest('.r')?.className ?? ''] ?? 'rgb(9, 9, 9)',
                backgroundColor: colors[element.id] ?? 'rgba(0, 0, 0, 0)',
            }) as CSSStyleDeclaration);
            return repository.findStyledFormulas(document);
        }

        afterEach(() => {
            document.body.innerHTML = '';
            jest.restoreAllMocks();
        });

        it('findStyledFormulas: the drawn ones with a background, or a part of another colour', () => {
            const formulas = load('<math class="reader-formula" id="a"><mrow><mi class="x">x</mi></mrow></math>'
                + '<math class="reader-formula" id="b"><mrow><mi class="r">x</mi></mrow></math>'
                + '<math class="reader-formula" id="c"><mi id="bg">x</mi></math>'
                + '<math class="reader-formula" id="d"><mi>x</mi></math>'
                + '<math id="e"><mi class="r">x</mi></math>', { r: 'red', bg: 'yellow', d: 'yellow' });

            expect(formulas.map((formula) => formula.id)).toEqual(['b', 'c', 'd']);
        });

        it('findStyledFormulas: none in a document that is in no frame', () => {
            const doc = new DOMParser().parseFromString('<math class="reader-formula"><mi>x</mi></math>', 'text/html');

            expect(repository.findStyledFormulas(doc)).toEqual([]);
        });

        it('readSource writes the background of the formula itself', () => {
            const [formula] = load('<math class="reader-formula" id="bg"><mi>x</mi></math>', { bg: 'rgb(255, 255, 0)' });

            expect(repository.readSource(formula))
                .toBe(`<math xmlns="${MATHML}" mathbackground="rgb(255, 255, 0)"><mi>x</mi></math>`);
        });

        it('readSource writes the colours of its parts, where one differs from what is around it', () => {
            const [formula] = load(
                '<math class="reader-formula" style="color: blue"><mrow class="r"><mi class="r">x</mi></mrow><mi id="bg">y</mi></math>',
                { r: 'rgb(255, 0, 0)', bg: 'rgb(255, 255, 0)' },
            );

            expect(repository.readSource(formula)).toBe(
                `<math xmlns="${MATHML}"><mrow class="r" mathcolor="rgb(255, 0, 0)"><mi class="r">x</mi></mrow>`
                + '<mi mathbackground="rgb(255, 255, 0)">y</mi></math>',
            );
        });
    });

    it('drawText: one line of text as wide as the system font sets it, escaped', () => {
        const context = { font: '', measureText: jest.fn(() => ({ width: 6999.2 })) };
        const getContext = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);

        const drawing = repository.drawText('a < b');

        expect(getContext).toHaveBeenCalledWith('2d');
        expect(context.measureText).toHaveBeenCalledWith('a < b');
        expect(context.font).toBe('1000px sans-serif');
        expect(drawing).toEqual(new FormulaDrawingEntity(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-200 -900 7400 1200">'
            + '<text font-family="sans-serif" font-size="1000">a &lt; b</text></svg>',
            7, 1.2, 0.3, null,
        ));
        getContext.mockRestore();
    });
});
