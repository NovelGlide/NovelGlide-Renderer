import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';

/**
 * `FoliateFixedLayoutDataSource`: a page that is one `svg` of `width="100%"
 * height="100%"` in a vertical document. A percentage of a `body` with no
 * width is no number, so the `svg` takes its width from its height and its
 * `viewBox`'s shape; WebKit 16.0 takes the shape the wrong way round (a 1000 x
 * 1500 `viewBox` drawn 2250 x 1500), and the page overflows to the left.
 *
 * jsdom lays nothing out, so each test says what the engine drew by giving the
 * `svg` a box, and the frame's `style` is changed as `FixedLayout` does once it
 * has sized the page, which is what the data source waits for.
 *
 * Techniques: equivalence partitioning (an engine that is right, one that is
 * wrong, a page that is not the case), boundary value (the tolerance, a
 * `viewBox` with no area or with a wrong count of numbers), decision table
 * (writing mode, width of the `body`, size of the `svg`).
 */
describe('FoliateFixedLayoutDataSource', () => {
    const repairer = new FoliateFixedLayoutDataSource();

    let frame: HTMLIFrameElement;

    /** What [builder] was told, to give the page its parts. */
    class Page {
        bodyStyle: string = 'writing-mode: vertical-rl; margin: 0';
        svgStyle: string = 'width: 100%; height: 100%';
        viewBox: string | null = '0 0 1000 1500';
        box: { width: number; height: number } = { width: 2250, height: 1500 };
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
        const svg = `<svg${viewBox} style="${page.svgStyle}"></svg>`;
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
        expect(svg.style.getPropertyValue('height')).toBe('100%');
    });

    it('leaves an svg an engine drew in its viewBox\'s shape alone', async () => {
        const svg = build({ box: { width: 1000, height: 1500 } });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('100%');
    });

    it('lets a box off by less than 1/128 of the shape be', async () => {
        const svg = build({ box: { width: 1000 * 1.007, height: 1500 } });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('100%');
    });

    it('lets a box off by exactly 1/128 of the shape be', async () => {
        const svg = build({ viewBox: '0 0 1000 1000', box: { width: 129, height: 128 } });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('100%');
    });

    it('puts right a box off by more than 1/128 of the shape', async () => {
        const svg = build({ box: { width: 1000 * 1.009, height: 1500 } });

        await sizeFrameAsync();

        expect(svg.style.getPropertyValue('width')).toBe('1000px');
    });

    it('does nothing before the frame is sized', () => {
        const svg = build();

        expect(svg.style.getPropertyValue('width')).toBe('100%');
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
        ['a page of vertical-lr that has its width', { bodyStyle: 'writing-mode: vertical-lr; width: 1000px' }],
        ['a body with a width of its own', { bodyStyle: 'writing-mode: vertical-rl; width: 100%' }],
        ['an svg with a size of its own', { svgStyle: 'width: 50%; height: 100%' }],
        ['an svg with only a width', { svgStyle: 'width: 100%' }],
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
    ] as [string, Partial<Page>][])('leaves %s as it is', async (_name, declared) => {
        const svg = build(declared);
        const before = svg.getAttribute('style');
        const setProperty = jest.spyOn(svg.style, 'setProperty');

        await sizeFrameAsync();

        expect(setProperty).not.toHaveBeenCalled();
        expect(svg.getAttribute('style')).toBe(before);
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

    it('takes a body whose width is auto as one with no width of its own', async () => {
        const svg = build({ bodyStyle: 'writing-mode: vertical-rl; width: auto' });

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
