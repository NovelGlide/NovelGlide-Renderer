import { BookTextBackdropDataSource } from '@src/core/book-text/data/data_sources/BookTextBackdropDataSource';

/** The backgrounds an element may have, as a browser computes them. */
interface FakeBackground {
    backgroundColor?: string;
    backgroundImage?: string;
    backgroundRepeat?: string;
    backgroundSize?: string;
}

const PAPER = 'url("blob:paper")';

/** The pictures [Image] loads, by URL: their size and their pixels as one colour each half; none fails. */
class FakePicture {
    constructor(
        readonly width: number,
        readonly height: number,
        readonly pixels: readonly number[][],
    ) {}
}

describe('BookTextBackdropDataSource', () => {
    let backgroundsById: Record<string, FakeBackground>;
    let picturesByUrl: Record<string, FakePicture>;
    let loadedUrls: string[];
    let drawnAreas: number[][];
    let doc: Document;
    let getComputedStyle: jest.SpyInstance;
    let dataSource: BookTextBackdropDataSource;

    /** What is behind `#text`, in `#box`, in the body, in the root. */
    function findBackdropOfText(): string {
        return dataSource.findBackdrop(doc.querySelector('#text')!).value;
    }

    /** Lays `#box` out [width] by [height]. */
    function layOutBox(width: number, height: number): void {
        const box = doc.querySelector('#box')!;
        Object.defineProperty(box, 'offsetWidth', { value: width });
        Object.defineProperty(box, 'offsetHeight', { value: height });
    }

    /** What is behind it before the pictures are read, whether there were any, and what is after. */
    async function findBackdropsAsync(): Promise<[string, boolean, string]> {
        const before = findBackdropOfText();
        const hadPictures = await dataSource.finishBackdropsAsync();
        return [before, hadPictures, findBackdropOfText()];
    }

    beforeEach(() => {
        backgroundsById = {};
        picturesByUrl = { 'blob:paper': new FakePicture(100, 100, [[200, 100, 50, 255]]) };
        loadedUrls = [];
        drawnAreas = [];
        dataSource = new BookTextBackdropDataSource();
        const frame = document.createElement('iframe');
        document.body.append(frame);
        doc = frame.contentDocument!;
        doc.documentElement.id = 'root';
        doc.body.id = 'body';
        doc.body.innerHTML = '<div id="box"><p id="text">甲</p></div>';
        getComputedStyle = jest.spyOn(doc.defaultView!, 'getComputedStyle').mockImplementation(({ id }) => ({
            backgroundColor: 'rgba(0, 0, 0, 0)',
            backgroundImage: 'none',
            backgroundRepeat: 'repeat',
            backgroundSize: 'auto',
            ...backgroundsById[id],
        }) as CSSStyleDeclaration);
        jest.spyOn(window, 'Image').mockImplementation(() => {
            const image = {
                src: '',
                naturalWidth: 0,
                naturalHeight: 0,
                decode: async (): Promise<void> => {
                    loadedUrls.push(image.src);
                    const picture = picturesByUrl[image.src];
                    if (picture === undefined) {
                        throw new Error('no such picture');
                    }
                    image.naturalWidth = picture.width;
                    image.naturalHeight = picture.height;
                },
            };
            return image as unknown as HTMLImageElement;
        });
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((function getContext(
            this: HTMLCanvasElement, kind: string,
        ) {
            expect([kind, this.width, this.height]).toEqual(['2d', 8, 8]);
            let pixels: readonly number[][] = [];
            return {
                drawImage: ({ src }: HTMLImageElement, ...area: number[]): void => {
                    drawnAreas.push(area);
                    ({ pixels } = picturesByUrl[src]);
                },
                getImageData: (...area: number[]): unknown => {
                    expect(area).toEqual([0, 0, 8, 8]);
                    return { data: new Uint8ClampedArray(pixels.flat()) };
                },
            };
        }) as never);
        jest.replaceProperty(window, 'innerWidth', 400);
        jest.replaceProperty(window, 'innerHeight', 800);
    });

    afterEach(() => {
        jest.restoreAllMocks();
        document.body.replaceChildren();
    });

    it('is transparent where nothing is painted, up to the root', () => {
        expect(findBackdropOfText()).toBe('rgba(0, 0, 0, 0)');
    });

    it.each<[string, Record<string, FakeBackground>, string]>([
        ['transparent for colours written another way', Object.fromEntries(['root', 'body', 'box', 'text']
            .map((id) => [id, { backgroundColor: 'color(srgb 1 1 1)' }])), 'rgba(0, 0, 0, 0)'],
        ['the root\'s', { root: { backgroundColor: 'rgb(1, 2, 3)' } }, 'rgb(1, 2, 3)'],
        ['its own over all under it', {
            text: { backgroundColor: 'rgb(9, 9, 9)' }, body: { backgroundColor: 'rgb(1, 2, 3)' },
        }, 'rgb(9, 9, 9)'],
        ['a translucent one over what is under it', {
            box: { backgroundColor: 'rgba(0, 0, 0, 0.5)' }, body: { backgroundColor: 'rgb(100, 200, 50)' },
        }, 'rgb(50, 100, 25)'],
        ['a translucent one over the page: translucent', { box: { backgroundColor: 'rgba(8, 8, 8, 0.5)' } },
            'rgba(8, 8, 8, 0.5)'],
        ['a gradient: the average of its stops', { box: {
            backgroundImage: 'linear-gradient(90deg, rgb(100, 0, 0), rgb(200, 100, 50) 50%)',
        } }, 'rgb(150, 50, 25)'],
        ['a gradient with a transparent stop: half of it, in the colour of the other', { box: {
            backgroundImage: 'radial-gradient(rgba(0, 0, 0, 0), rgb(200, 100, 50))',
        } }, 'rgba(200, 100, 50, 0.5)'],
        ['a gradient of transparent stops: nothing', { box: {
            backgroundImage: 'linear-gradient(rgba(9, 9, 9, 0), rgba(9, 9, 9, 0))',
        } }, 'rgba(0, 0, 0, 0)'],
        ['a gradient of colours written another way: nothing', { box: {
            backgroundImage: 'linear-gradient(color(srgb 1 1 1), color(srgb 0 0 0))', backgroundColor: 'rgb(1, 2, 3)',
        } }, 'rgb(1, 2, 3)'],
        ['a gradient with one stop in a colour written another way: the other', { box: {
            backgroundImage: 'linear-gradient(rgb(none 1 2), rgb(200, 100, 50))',
        } }, 'rgb(200, 100, 50)'],
        ['a gradient drawn as a line under the text: nothing', { box: {
            backgroundImage: 'linear-gradient(rgb(200, 0, 0), rgb(200, 0, 0))', backgroundRepeat: 'no-repeat', backgroundSize: '100% 2px',
        } }, 'rgba(0, 0, 0, 0)'],
        ['a gradient drawn once over the box: as any other', { box: {
            backgroundImage: 'linear-gradient(rgb(200, 0, 0), rgb(200, 0, 0))', backgroundRepeat: 'no-repeat',
        } }, 'rgb(200, 0, 0)'],
        ['an image of another kind: nothing', { box: { backgroundImage: 'image-set("a.png" 1x)' } }, 'rgba(0, 0, 0, 0)'],
        ['a gradient whose stops are placed by nested sums: the average of all of them', { box: {
            backgroundImage: 'linear-gradient(rgb(100, 0, 0) min(9px, calc(10% + 2px)), rgb(200, 100, 50))',
        } }, 'rgb(150, 50, 25)'],
        ['two gradients: the first on top, both over the colour', { box: {
            backgroundImage: 'linear-gradient(rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.5)), '
                + 'repeating-linear-gradient(rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0.5))',
            backgroundColor: 'rgb(55, 155, 255)',
        } }, 'rgb(77.5, 102.5, 127.5)'],
    ])('is %s', (_name, backgrounds, expected) => {
        backgroundsById = backgrounds;
        layOutBox(300, 60);

        expect(findBackdropOfText()).toBe(expected);
    });

    describe('an image that may be an ornament, on a page that isn\'t laid out yet', () => {
        const LARGE_GRADIENT = {
            backgroundImage: 'linear-gradient(rgb(200, 0, 0), rgb(200, 0, 0))', backgroundRepeat: 'no-repeat',
        };

        it.each<[string, FakeBackground, string]>([
            ['a line', { ...LARGE_GRADIENT, backgroundSize: '100% 2px' }, 'rgba(0, 0, 0, 0)'],
            ['a background', LARGE_GRADIENT, 'rgb(200, 0, 0)'],
        ])('is left out, and measured once it is: %s', async (_name, background, expected) => {
            backgroundsById = { box: background };
            const before = findBackdropOfText();
            const finishing = dataSource.finishBackdropsAsync();
            layOutBox(300, 60);

            expect([before, await finishing, findBackdropOfText()]).toEqual(['rgba(0, 0, 0, 0)', true, expected]);
            expect(await dataSource.finishBackdropsAsync()).toBe(false);
        });

        it.each([[300, 0], [0, 60]])('has no layout at %s by %s', async (width, height) => {
            backgroundsById = { box: LARGE_GRADIENT };
            layOutBox(width, height);

            expect(findBackdropOfText()).toBe('rgba(0, 0, 0, 0)');
            expect(await dataSource.finishBackdropsAsync()).toBe(true);
        });

        it('is left out too when it is a picture that was read for another document', async () => {
            backgroundsById = { body: { backgroundImage: PAPER } };
            await findBackdropsAsync();
            backgroundsById = { box: { backgroundImage: PAPER, backgroundRepeat: 'no-repeat' } };
            doc.body.innerHTML = '<div id="box"><p id="text">甲</p></div>';
            const before = dataSource.findBackdrop(doc.querySelector('#box')!).value;
            const finishing = dataSource.finishBackdropsAsync();
            layOutBox(1000, 1000);

            expect([before, await finishing]).toEqual(['rgb(200, 100, 50)', true]);
        });
    });

    it('does not lay the page out for a background with nothing to see', () => {
        const readWidth = jest.fn(() => 300);
        Object.defineProperty(doc.querySelector('#box')!, 'offsetWidth', { get: readWidth });
        backgroundsById = { box: { backgroundImage: 'image-set("a.png" 1x)', backgroundRepeat: 'no-repeat' } };

        expect(findBackdropOfText()).toBe('rgba(0, 0, 0, 0)');
        expect(readWidth).not.toHaveBeenCalled();
    });

    it('goes by the colour alone where there is no image, whatever its repeat and size say', () => {
        backgroundsById = { box: { backgroundColor: 'rgb(1, 2, 3)', backgroundRepeat: undefined, backgroundSize: undefined } };

        expect(findBackdropOfText()).toBe('rgb(1, 2, 3)');
    });

    it('reads the background of each element once', () => {
        backgroundsById = { body: { backgroundColor: 'rgb(1, 2, 3)' } };
        findBackdropOfText();
        backgroundsById = { body: { backgroundColor: 'rgb(4, 5, 6)' }, text: { backgroundColor: 'rgb(4, 5, 6)' } };

        expect(findBackdropOfText()).toBe('rgb(1, 2, 3)');
        expect(dataSource.findBackdrop(doc.querySelector('#box')!).value).toBe('rgb(1, 2, 3)');
        expect(getComputedStyle).toHaveBeenCalledTimes(4);
    });

    it('works out what is behind each element once', () => {
        const box = doc.querySelector('#box')!;
        const backdrop = dataSource.findBackdrop(box);

        expect(dataSource.findBackdrop(box)).toBe(backdrop);
        expect(dataSource.findBackdrop(doc.body)).toBe(dataSource.findBackdrop(doc.body));
    });

    it('has nothing to finish, and keeps its answers, where there is no image', async () => {
        const backdrop = dataSource.findBackdrop(doc.body);

        expect(await dataSource.finishBackdropsAsync()).toBe(false);
        expect(dataSource.findBackdrop(doc.body)).toBe(backdrop);
    });

    it('is transparent in a document whose frame is gone', () => {
        const gone = document.implementation.createHTMLDocument();

        expect(dataSource.findBackdrop(gone.body).value).toBe('rgba(0, 0, 0, 0)');
    });

    describe('a picture', () => {
        it('counts once it is read, as its average, over the colour under it', async () => {
            picturesByUrl['blob:paper'] = new FakePicture(100, 100, [[200, 100, 0, 255], [100, 0, 50, 255]]);
            backgroundsById = { body: { backgroundImage: PAPER, backgroundColor: 'rgb(1, 2, 3)' } };

            expect(await findBackdropsAsync()).toEqual(['rgb(1, 2, 3)', true, 'rgb(150, 50, 25)']);
            expect(drawnAreas).toEqual([[0, 0, 8, 8]]);
        });

        it('lets the colour under it through as far as its pixels are transparent', async () => {
            picturesByUrl['blob:paper'] = new FakePicture(100, 100, [[200, 100, 0, 255], [9, 9, 9, 0]]);
            backgroundsById = { body: { backgroundImage: PAPER, backgroundColor: 'rgb(0, 0, 100)' } };

            expect((await findBackdropsAsync())[2]).toBe('rgb(100, 50, 50)');
        });

        it('is loaded once, for any number of elements, and there is nothing to read afterwards', async () => {
            backgroundsById = { body: { backgroundImage: PAPER }, box: { backgroundImage: PAPER } };
            await findBackdropsAsync();

            expect(await dataSource.finishBackdropsAsync()).toBe(false);
            findBackdropOfText();
            expect(loadedUrls).toEqual(['blob:paper']);
        });

        it('leaves the backgrounds as they were read before it', async () => {
            backgroundsById = { body: { backgroundImage: PAPER, backgroundSize: '10%', backgroundRepeat: 'no-repeat' } };
            findBackdropOfText();
            backgroundsById = { body: { backgroundColor: 'rgb(4, 5, 6)' } };
            await dataSource.finishBackdropsAsync();

            expect(findBackdropOfText()).toBe('rgba(0, 0, 0, 0)');
        });

        it('that can\'t be read is as none, and is not tried again', async () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            backgroundsById = { body: { backgroundImage: 'url("blob:gone")', backgroundColor: 'rgb(1, 2, 3)' } };

            expect(await findBackdropsAsync()).toEqual(['rgb(1, 2, 3)', true, 'rgb(1, 2, 3)']);
            expect(await dataSource.finishBackdropsAsync()).toBe(false);
            expect(warn.mock.calls).toEqual([
                ['[BookTextBackdrop] a background picture was not read:', expect.any(Error)],
            ]);
        });

        it.each<[string, string, string, [number, number], boolean]>([
            ['a banner as large as the box', 'no-repeat', 'auto', [300, 60], true],
            ['an icon beside the text', 'no-repeat', 'auto', [20, 20], false],
            ['a pattern', 'repeat', 'auto', [20, 20], true],
        ])('that is %s: over a box of 300 by 60', async (_name, backgroundRepeat, backgroundSize, [width, height], isBehindText) => {
            layOutBox(300, 60);
            picturesByUrl['blob:paper'] = new FakePicture(width, height, [[200, 100, 50, 255]]);
            backgroundsById = { box: { backgroundImage: PAPER, backgroundRepeat, backgroundSize } };

            expect((await findBackdropsAsync())[2]).toBe(isBehindText ? 'rgb(200, 100, 50)' : 'rgba(0, 0, 0, 0)');
        });

        it.each(['body', 'root'])('of the %s is measured by the page, which it goes over', async (id) => {
            backgroundsById = { [id]: { backgroundImage: PAPER, backgroundRepeat: 'no-repeat' } };
            picturesByUrl['blob:paper'] = new FakePicture(200, 400, [[200, 100, 50, 255]]);
            expect((await findBackdropsAsync())[2]).toBe('rgb(200, 100, 50)');

            backgroundsById[id].backgroundImage = 'url("blob:low")';
            picturesByUrl['blob:low'] = new FakePicture(200, 399, [[200, 100, 50, 255]]);
            dataSource = new BookTextBackdropDataSource();
            expect((await findBackdropsAsync())[2]).toBe('rgba(0, 0, 0, 0)');
        });

        it('takes its own place in the lists of sizes and repeats, which start again when they are shorter', async () => {
            layOutBox(300, 60);
            picturesByUrl['blob:icon'] = new FakePicture(12, 12, [[255, 0, 0, 255]]);
            backgroundsById = { box: {
                backgroundImage: `url("blob:icon"), ${PAPER}, url("blob:icon")`,
                backgroundRepeat: 'no-repeat, repeat',
                backgroundSize: 'auto',
            } };

            expect((await findBackdropsAsync())[2]).toBe('rgb(200, 100, 50)');
        });

        it('whose address holds commas, parentheses and quotes is found', async () => {
            const url = 'data:image/svg+xml,a(b,\\"c)';
            picturesByUrl[url] = new FakePicture(9, 9, [[200, 100, 50, 255]]);
            backgroundsById = { box: { backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.5)), url("${url}")` } };

            expect((await findBackdropsAsync())[2]).toBe('rgb(100, 50, 25)');
        });

        it('laid out two ways is judged each way', async () => {
            backgroundsById = {
                body: { backgroundImage: PAPER, backgroundRepeat: 'no-repeat' },
                box: { backgroundImage: PAPER, backgroundRepeat: 'repeat' },
            };
            await findBackdropsAsync();

            expect(dataSource.findBackdrop(doc.body).value).toBe('rgba(0, 0, 0, 0)');
            expect(findBackdropOfText()).toBe('rgb(200, 100, 50)');
        });
    });

    describe('a picture of the page the text is placed over', () => {
        const BOX = new DOMRect(10, 20, 30, 40);
        let elementsFromPoint: jest.Mock;

        /** A page of `#wrap`, which holds the picture, and `#box`, over it, which holds the text. */
        function layOutPage(picture: string): void {
            doc.body.innerHTML = `<div id="wrap">${picture}</div><div id="box"><p id="text">甲</p></div>`;
            const bitmap = doc.querySelector('img, image');
            if (bitmap !== null) {
                (bitmap as HTMLImageElement).src = 'blob:paper';
            }
            // From the top down, as the browser answers.
            elementsFromPoint = jest.fn(() => ['#text', '#box', 'img, image', '#wrap', '#body', '#root']
                .flatMap((selector) => doc.querySelector(selector) ?? []));
            doc.elementsFromPoint = elementsFromPoint;
        }

        function findBackdropAtText(findBox: () => DOMRect | undefined = () => BOX): string {
            return dataSource.findBackdropAt(doc.querySelector('#text')!, findBox).value;
        }

        it.each(['<img>', '<svg><image/></svg>'])('counts as its average: %s', (picture) => {
            layOutPage(picture);

            expect(findBackdropAtText()).toBe('rgb(200, 100, 50)');
            expect(elementsFromPoint.mock.calls).toEqual([[25, 40]]);
            expect(drawnAreas).toEqual([[0, 0, 8, 8]]);
        });

        it('stands over what it is in, and under what the text is in', () => {
            layOutPage('<img>');
            picturesByUrl['blob:paper'] = new FakePicture(9, 9, [[200, 100, 0, 255], [0, 0, 0, 0]]);
            backgroundsById = { wrap: { backgroundColor: 'rgb(0, 0, 100)' }, box: { backgroundColor: 'rgba(0, 0, 0, 0.5)' } };

            expect(findBackdropAtText()).toBe('rgb(50, 25, 25)');
        });

        it('leaves out what lies over it without the text, and what it is in as well as the text only once', () => {
            layOutPage('<img>');
            const note = doc.createElement('div');
            note.id = 'note';
            elementsFromPoint.mockReturnValue([doc.querySelector('#text')!, note, doc.querySelector('img')!, doc.body]);
            backgroundsById = { note: { backgroundColor: 'rgb(1, 1, 1)' }, body: { backgroundColor: 'rgb(2, 2, 2)' } };

            expect(findBackdropAtText()).toBe('rgb(200, 100, 50)');
        });

        it('counts where it lies over the text too, as a scan does over the words read from it', () => {
            layOutPage('<img>');
            elementsFromPoint.mockReturnValue([doc.querySelector('img')!, doc.querySelector('#text')!]);

            expect(findBackdropAtText()).toBe('rgb(200, 100, 50)');
        });

        it('is read once', () => {
            layOutPage('<img>');
            findBackdropAtText();
            findBackdropAtText();

            expect(drawnAreas).toHaveLength(1);
        });

        it('that can\'t be read is as none, and is not tried again', () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            layOutPage('<img>');
            const error = new Error('broken');
            jest.mocked(HTMLCanvasElement.prototype.getContext).mockImplementation(() => { throw error; });
            backgroundsById = { box: { backgroundColor: 'rgb(1, 2, 3)' } };

            expect([findBackdropAtText(), findBackdropAtText()]).toEqual(['rgb(1, 2, 3)', 'rgb(1, 2, 3)']);
            expect(warn.mock.calls).toEqual([['[BookTextBackdrop] a picture under the text was not read:', error]]);
        });

        it('elsewhere on the page doesn\'t count', () => {
            layOutPage('<img>');
            elementsFromPoint.mockReturnValue([doc.querySelector('#text')!, doc.body]);
            backgroundsById = { box: { backgroundColor: 'rgb(1, 2, 3)' } };

            expect(findBackdropAtText()).toBe('rgb(1, 2, 3)');
        });

        it('text with no box goes by the elements it is in', () => {
            layOutPage('<img>');

            expect(findBackdropAtText(() => undefined)).toBe('rgba(0, 0, 0, 0)');
            expect(elementsFromPoint).not.toHaveBeenCalled();
        });

        it('a document with no picture is not asked for a box, and is looked through once', () => {
            layOutPage('');
            const findBox = jest.fn();
            const querySelector = jest.spyOn(doc, 'querySelector');

            const element = doc.body;
            dataSource.findBackdropAt(element, findBox);
            dataSource.findBackdropAt(element, findBox);

            expect(findBox).not.toHaveBeenCalled();
            expect(querySelector).toHaveBeenCalledTimes(1);
        });
    });
});
