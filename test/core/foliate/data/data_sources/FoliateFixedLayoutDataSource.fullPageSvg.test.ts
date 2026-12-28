import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';

/**
 * `FoliateFixedLayoutDataSource`: a page that is one `svg` of `width="100%"
 * height="100%"` in a vertical document. A percentage of a `body` with no
 * width is no number, so the `svg` takes its width from its height and its
 * `viewBox`'s shape; WebKit 16.0 takes the shape the wrong way round (a 1000 x
 * 1500 `viewBox` drawn 2250 x 1500), and the page overflows to the left.
 *
 * jsdom lays nothing out, so each test says what the engine drew by giving the
 * `svg` a box and the frame's window a width, and the frame's `style` is
 * changed as `FixedLayout` does once it has sized the page, which is what the
 * data source waits for. A laid-out page answers `getComputedStyle` in used
 * pixels (`2250px`, not `100%`), which jsdom does not: one test has it do so,
 * as a real engine does, and the size the page asked for is read from the
 * `svg` itself.
 *
 * Techniques: equivalence partitioning (an engine that is right, one that is
 * wrong, a page that is not the case), boundary value (the tolerance, the
 * width of the page, a `viewBox` with no area or with a wrong count of
 * numbers), decision table (writing mode, size the `svg` asks for, size it
 * was drawn at).
 */
describe('FoliateFixedLayoutDataSource', () => {
    const repairer = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource());

    let frame: HTMLIFrameElement;

    /** What [builder] was told, to give the page its parts. */
    class Page {
        bodyStyle: string = 'writing-mode: vertical-rl; margin: 0';
        /** The `width` and `height` attributes of the `svg`, as the book writes them. */
        svgAttributes: string = 'width="100%" height="100%"';
        svgStyle: string = '';
        viewBox: string | null = '0 0 1000 1500';
        box: { width: number; height: number } = { width: 2250, height: 1500 };
        /** The width of the frame's window, which a page of `100%` is never wider than. */
        pageWidth: number = 1000;
        /** What `body > svg` is nested in, when the page nests it. */
        wrapper: string | null = null;

        constructor(declared: Partial<Page> = {}) {
            Object.assign(this, declared);
        }
    }

    /** The `svg` of a page built from [declared], with its frame watched. */
    function build(declared: Partial<Page> = {}): SVGSVGElement {
        const page = new Page(declared);
        frame = document.createElement('iframe');
        document.body.append(frame);
        const doc = frame.contentDocument!;
        const viewBox = page.viewBox === null ? '' : ` viewBox="${page.viewBox}"`;
        const svg = `<svg${viewBox} ${page.svgAttributes} style="${page.svgStyle}"></svg>`;
        Object.defineProperty(frame.contentWindow!, 'innerWidth', { value: page.pageWidth, configurable: true });
        doc.body.setAttribute('style', page.bodyStyle);
        doc.body.innerHTML = page.wrapper === null ? svg : `<${page.wrapper}>${svg}</${page.wrapper}>`;
        const element = doc.querySelector('svg')!;
        jest.spyOn(element, 'getBoundingClientRect').mockReturnValue(
            { width: page.box.width, height: page.box.height } as DOMRect,
        );
        repairer.watchFullPageSvg(doc);
        return element;
    }

    /** What `FixedLayout` does to the frame once the page is loaded: sets its size, which the data source hears of. */
    async function sizeFrameAsync(): Promise<void> {
        frame.style.width = '1000px';
        frame.style.height = '1500px';
        await Promise.resolve();
    }

    afterEach(() => {
        document.body.replaceChildren();
        jest.restoreAllMocks();
    });

    it('gives an svg drawn in the wrong shape the width its viewBox and its height call for', async () => {
        const svg = build();

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('1000px');
        expect(svg.style.getPropertyPriority('width')).toBe('important');
    });

    it('takes the height as it is, and does not set one', async () => {
        const svg = build({ viewBox: '0 0 800 1200', box: { width: 1800, height: 1200 } });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('800px');
        expect(svg.style.getPropertyValue('height')).toBe('');
    });

    it('leaves an svg an engine drew in its viewBox\'s shape alone', async () => {
        const svg = build({ box: { width: 1000, height: 1500 } });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('');
    });

    it('lets a box off by less than 1/128 of the shape be', async () => {
        const svg = build({ box: { width: 1000 * 1.007, height: 1500 } });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('');
    });

    it('lets a box off by exactly 1/128 of the shape be', async () => {
        const svg = build({ viewBox: '0 0 1000 1000', box: { width: 129, height: 128 } });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('');
    });

    it('puts right a box off by more than 1/128 of the shape', async () => {
        const svg = build({ box: { width: 1000 * 1.009, height: 1500 } });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('1000px');
    });

    it('does nothing before the frame is sized', () => {
        const svg = build();

        expect(svg.style.getPropertyValue('width')).toBe('');
    });

    it('acts again each time the frame is sized', async () => {
        const svg = build();
        await sizeFrameAsync();
        svg.style.setProperty('width', '100%');

        frame.style.width = '900px';
        await Promise.resolve();

        expect(svg.style.getPropertyValue('width')).toBe('1000px');
    });

    it.each([
        ['a horizontal page', { bodyStyle: 'margin: 0' }],
        ['an svg that asks for another size', { svgAttributes: 'width="50%" height="100%"' }],
        ['an svg that asks for pixels', { svgAttributes: 'width="800" height="100%"' }],
        ['an svg that asks for only a width', { svgAttributes: 'width="100%"' }],
        ['an svg that asks for only a height', { svgAttributes: 'height="100%"' }],
        ['an svg that asks for nothing', { svgAttributes: '' }],
        ['an svg whose inline style asks for another size', { svgStyle: 'width: 50%' }],
        ['an svg that is not directly in the body', { wrapper: 'div' }],
        ['an svg with no viewBox', { viewBox: null }],
        ['an svg with a viewBox of no width', { viewBox: '0 0 0 1500' }],
        ['an svg with a viewBox of no height', { viewBox: '0 0 1000 0' }],
        ['an svg with a viewBox of negative size', { viewBox: '0 0 -1000 1500' }],
        ['an svg with a viewBox of no size at all', { viewBox: '0 0 0 0' }],
        ['an svg with a viewBox that is no numbers', { viewBox: 'a b c d' }],
        ['an svg with a viewBox of three numbers', { viewBox: '0 0 1000' }],
        ['an svg with a viewBox of five numbers', { viewBox: '0 0 1000 1500 7' }],
        ['an svg with no box (not laid out)', { box: { width: 0, height: 0 } }],
        ['an svg with a width and no height', { box: { width: 2250, height: 0 } }],
        ['an svg narrower than the page', { box: { width: 900, height: 1500 } }],
        ['an svg as wide as the page, in another shape', { viewBox: '0 0 500 1500', box: { width: 1000, height: 1500 } }],
    ] as [string, Partial<Page>][])('leaves %s as it is', async (_name, declared) => {
        const svg = build(declared);
        const before = svg.getAttribute('style');
        const setProperty = jest.spyOn(svg.style, 'setProperty');

        await sizeFrameAsync();

        expect(setProperty).not.toHaveBeenCalled();
        expect(svg.getAttribute('style')).toBe(before);
    });

    it('puts right an svg a pixel wider than the page, in another shape', async () => {
        const svg = build({ viewBox: '0 0 500 1500', box: { width: 1001, height: 1500 } });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('500px');
    });

    it('reads the size an svg asks for from its inline style, as well as its attributes', async () => {
        const svg = build({ svgAttributes: '', svgStyle: 'width: 100%; height: 100%' });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('1000px');
    });

    it('takes the inline style over the attribute, as the cascade does', async () => {
        const svg = build({ svgAttributes: 'width="50%" height="100%"', svgStyle: 'width: 100%' });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('1000px');
    });

    it.each([
        ['vertical-rl', 'writing-mode: vertical-rl; margin: 0'],
        ['vertical-lr', 'writing-mode: vertical-lr; margin: 0'],
    ])('puts right the svg of a %s page', async (_name, bodyStyle) => {
        const svg = build({ bodyStyle });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('1000px');
    });

    it('reads what the svg asks for, not the pixels a laid-out page answers with', async () => {
        const svg = build();
        const view = frame.contentWindow!;
        const real = view.getComputedStyle.bind(view);
        jest.spyOn(view, 'getComputedStyle').mockImplementation((element: Element) => (
            { writingMode: real(element).writingMode, width: '2250px', height: '1500px' } as CSSStyleDeclaration
        ));

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('1000px');
    });

    it.each([
        ['commas', '0,0,1000,1500'],
        ['commas and spaces', '0, 0, 1000, 1500'],
        ['several spaces', '0   0  1000   1500'],
        ['spaces around it', '  0 0 1000 1500\n'],
    ])('reads a viewBox written with %s', async (_name, viewBox) => {
        const svg = build({ viewBox });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('1000px');
    });

    it('leaves alone an element that is no svg', async () => {
        const svg = build();
        const impostor = frame.contentDocument!.createElement('div');
        impostor.setAttribute('viewBox', '0 0 1000 1500');
        impostor.setAttribute('style', 'width: 100%; height: 100%');
        jest.spyOn(impostor, 'getBoundingClientRect').mockReturnValue({ width: 2250, height: 1500 } as DOMRect);
        frame.contentDocument!.body.append(impostor);

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('1000px');
        expect(impostor.style.getPropertyValue('width')).toBe('100%');
    });

    it('does nothing for a document in no frame', () => {
        const doc = document.implementation.createHTMLDocument('detached');

        expect(() => repairer.watchFullPageSvg(doc)).not.toThrow();
    });

    it('does nothing for a document that has no body', async () => {
        build();
        frame.contentDocument!.body.remove();

        await expect(sizeFrameAsync()).resolves.toBeUndefined();
    });
});
