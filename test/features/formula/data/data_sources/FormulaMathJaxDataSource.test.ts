import { FormulaMathJaxDataSource } from '@src/features/formula/data/data_sources/FormulaMathJaxDataSource';
import type { FormulaDrawingEntity } from '@src/features/formula/domain/entities/FormulaDrawingEntity';
import fontFiles from '@src/app/formula-font-files.json';

const MATHML = 'http://www.w3.org/1998/Math/MathML';

/** The real MathJax, with the font's own files read from its package. */
describe('FormulaMathJaxDataSource', () => {
    const loadFontFile = jest.fn((path: string) => {
        jest.requireActual(path.replace(/^fonts/, '@mathjax/mathjax-newcm-font/svg/dynamic'));
    });
    const dataSource = new FormulaMathJaxDataSource(loadFontFile, 'fonts', new Set(fontFiles));
    let warn: jest.SpyInstance;

    beforeAll(() => {
        Object.assign(globalThis, { MathJax: dataSource.buildGlobal() });
    });

    afterAll(() => {
        Reflect.deleteProperty(globalThis, 'MathJax');
    });

    beforeEach(() => {
        loadFontFile.mockClear();
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => warn.mockRestore());

    function draw(content: string): FormulaDrawingEntity | null {
        return dataSource.drawFormula(`<math xmlns="${MATHML}">${content}</math>`);
    }

    it('draws a formula as one svg of its own, with its box in em and 0.2em more at its sides', () => {
        const drawing = draw('<mfrac><mi>a</mi><mi>b</mi></mfrac>')!;
        const svg = new DOMParser().parseFromString(drawing.svg, 'image/svg+xml').documentElement;
        const [left, top, width, height] = svg.getAttribute('viewBox')!.split(' ').map(Number);

        expect(svg.localName).toBe('svg');
        expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
        expect(svg.querySelectorAll('path').length).toBeGreaterThan(1);
        expect(svg.hasAttribute('style')).toBe(false);
        expect(drawing.svg).not.toContain(' data-');
        expect(drawing.width).toBeCloseTo(width / 1000 - 0.4);
        expect(drawing.height).toBeCloseTo(height / 1000);
        expect(left).toBe(-200);
        const [plain, accented] = ['<mi>x</mi>', '<mover><mi>x</mi><mo>^</mo></mover>'].map((content) => draw(content)!);
        // An x is 0.442em high and reaches 0.011em under the line.
        expect(plain.height).toBeCloseTo(0.12 + 0.453 + 0.05);
        expect(plain.depth).toBeCloseTo(0.011 + 0.05);
        expect(accented.height).toBeGreaterThan(plain.height);
        expect([svg.getAttribute('width'), svg.getAttribute('height')]).toEqual([`${width / 1000}em`, `${height / 1000}em`]);
        expect(drawing.depth).toBeCloseTo((top + height) / 1000);
        expect(drawing.width).toBeGreaterThan(0.3);
        expect(drawing.depth).toBeGreaterThan(0.1);
        expect(drawing.depth).toBeLessThan(drawing.height);
    });

    it('a long formula in a line of text is one picture with all of it', () => {
        const drawing = draw(Array.from({ length: 60 }, () => '<mi>x</mi><mo>+</mo>').join(''))!;

        expect(drawing.svg.match(/<use/g)).toHaveLength(120);
        expect(drawing.width).toBeGreaterThan(60);
    });

    it('draws the brackets of mfenced', () => {
        const count = (drawing: FormulaDrawingEntity | null): number => drawing!.svg.match(/<use/g)!.length;

        expect(count(draw('<mfenced><mi>x</mi></mfenced>')) - count(draw('<mi>x</mi>'))).toBe(2);
    });

    describe('the colours of a formula', () => {
        function parse(svg: string): Element {
            return new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
        }

        /** The mask, the wider copy, the backgrounds and the glyphs. */
        function listLayers(colors: Element): Element[] {
            return Array.from(colors.children).filter(({ localName }) => localName === 'g')
                .flatMap((group) => Array.from(group.children));
        }

        it.each([['no colour', ''], ['the text\'s own colour', ' mathcolor="currentColor"']])('%s: no picture of them', (_, attribute) => {
            expect(draw(`<mi${attribute}>x</mi>`)!.colorsSvg).toBeNull();
        });

        it('a coloured part is in its colour, over a wider copy of itself, and the rest is not painted', () => {
            const drawing = draw('<mi mathcolor="red">x</mi><mi>y</mi>')!;
            const colors = parse(drawing.colorsSvg!);
            const [, bleed, backgrounds, glyphs] = listLayers(colors);

            expect(colors.getAttribute('viewBox')).toBe(parse(drawing.svg).getAttribute('viewBox'));
            expect(bleed.getAttribute('stroke-width')).toBe('50');
            expect(glyphs.getAttribute('stroke-width')).toBe('0');
            for (const layer of [bleed, glyphs]) {
                expect(layer.getAttribute('fill')).toBe('none');
                expect(layer.querySelectorAll('[fill="red"][stroke="red"]')).toHaveLength(1);
            }
            expect(backgrounds.querySelector('[fill="red"]')).toBeNull();
            expect(drawing.colorsSvg).not.toContain(' data-');
        });

        it('a background is painted with the glyphs in the text\'s colour cut out of it', () => {
            const colors = parse(draw('<mrow mathbackground="yellow"><mi>x</mi><mi mathcolor="red">y</mi></mrow>')!.colorsSvg!);
            const [mask, bleed, backgrounds, glyphs] = listLayers(colors);
            const [kept, cut] = Array.from(mask.children);

            expect(backgrounds.getAttribute('mask')).toBe(`url(#${mask.id})`);
            expect(kept.getAttribute('fill')).toBe('white');
            expect(cut.getAttribute('fill')).toBe('black');
            expect(cut.querySelectorAll('[fill="none"]')).toHaveLength(1);
            // Both reach over the whole picture.
            const box = colors.getAttribute('viewBox')!.split(' ');
            for (const part of [mask, kept]) {
                expect(['x', 'y', 'width', 'height'].map((name) => part.getAttribute(name))).toEqual(box);
            }
            expect(mask.getAttribute('maskUnits')).toBe('userSpaceOnUse');
            expect(backgrounds.querySelectorAll('g[fill="none"][stroke="none"]')).toHaveLength(2);
            const [rect] = Array.from(backgrounds.querySelectorAll('rect'));
            expect([rect.getAttribute('fill'), rect.getAttribute('stroke'), rect.getAttribute('stroke-width')])
                .toEqual(['yellow', 'yellow', '50']);
            expect([mask, bleed, glyphs].flatMap((part) => Array.from(part.querySelectorAll('[fill="yellow"]')))).toEqual([]);
        });
    });

    it('a background alone is a colour, and the line of a fraction is no background', () => {
        expect(draw('<mi mathbackground="yellow">x</mi>')!.colorsSvg).toContain('fill="yellow"');
        const fraction = '<mfrac><mi>a</mi><mi>b</mi></mfrac>';

        expect(draw(fraction)!.colorsSvg).toBeNull();
        // Its line, in the wider copy and in the glyphs, and the mask's own.
        expect(draw(`<mstyle mathcolor="red">${fraction}</mstyle>`)!.colorsSvg!.match(/<rect/g)).toHaveLength(5);
    });

    it('loads a font file the first time a formula needs it, and not again', () => {
        expect(draw('<mi mathvariant="double-struck">C</mi>')).not.toBeNull();
        expect(loadFontFile.mock.calls).toEqual([['fonts/double-struck.js']]);

        expect(draw('<mi mathvariant="double-struck">R</mi>')).not.toBeNull();
        expect(loadFontFile).toHaveBeenCalledTimes(1);
    });

    it.each([['a script whose file is left out', '⠃'], ['a script the font lacks', '中']])(
        '%s is drawn as text, and no file is asked for',
        (_, text) => {
            expect(draw(`<mi>${text}</mi>`)!.svg).toMatch(new RegExp(`<text[^>]*>${text}</text>`));
            expect(loadFontFile).not.toHaveBeenCalled();
            expect(warn).not.toHaveBeenCalled();
        },
    );

    it.each([
        ['a fraction of one part', '<mfrac><mi>a</mi></mfrac>'],
        ['an element MathML has not', '<mfoo><mi>q</mi></mfoo>'],
    ])('%s can\'t be drawn', (_, content) => {
        expect(draw(content)).toBeNull();
    });

    it('a font file that can\'t be loaded fails that formula, and the log quotes nothing of the book', () => {
        loadFontFile.mockImplementationOnce(() => { throw new Error('secret'); });

        expect(draw('<mi mathvariant="fraktur">Q</mi>')).toBeNull();
        // MathJax itself warns of the file first.
        expect(warn.mock.calls.map(([message]) => String(message)))
            .toEqual(['Error: secret', '[Formula] MathJax could not read a formula']);
        expect(draw('<mi>x</mi>')).not.toBeNull();
    });

    it('every font file named in the list is one the font has, and loads', () => {
        for (const name of fontFiles) {
            expect(() => loadFontFile(`fonts/${name}.js`)).not.toThrow();
        }
    });
});
