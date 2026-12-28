import { TextMarkBackingDataSource } from '@src/features/text-mark/data/data_sources/TextMarkBackingDataSource';
import { TextMarkMarginEntity } from '@src/features/text-mark/domain/entities/TextMarkMarginEntity';
import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';
import { TextMarkNodeBoxesEntity } from '@src/features/text-mark/domain/entities/TextMarkNodeBoxesEntity';
import { BookTextViewportRectEntity } from '@src/core/book-text/domain/entities/BookTextViewportRectEntity';
import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';
import {
    buildTextNode, FakeBox, type FakeLaidOutSection, FakeLayoutOptions, FakePageBox, type FakeSheet, FakeStyle, layOut, tearDownLayout,
} from '../../../../support/FakeLayout';

/**
 * `TextMarkBackingDataSource` painting a solid colour behind marked text, as
 * background layers of the block the text sits in, and taking it off.
 *
 * jsdom keeps no list of positions or repeats, so what is written is read from
 * the calls of the block's `style.setProperty`, and what is left on the block
 * from its `style` attribute.
 */

const KEY = 'ng-read-aloud:0';

const OTHER_KEY = 'ng-read-aloud:1';

const LIGHT_PAGE_COLOR = 'rgba(255.0, 255.0, 255.0, 1.0)';

const DARK_PAGE_COLOR = 'rgba(18.0, 18.0, 18.0, 1.0)';

const WHITE = 'rgb(255, 255, 255)';

const BLACK = 'rgb(0, 0, 0)';

/** A section laid out from [html] with [sheet], on a page of [pageColor]. */
function layOutPage(html: string, sheet: FakeSheet = {}, pageColor: string = LIGHT_PAGE_COLOR): FakeLaidOutSection {
    const section = layOut(html, sheet, FakeLayoutOptions.buildFlowingText());
    section.doc.documentElement.style.setProperty('--reader-page-color', pageColor);
    return section;
}

/** The boxes of the text node [data] of [section]: by default one inside a block 400 × 40 px at the page's corner. */
function buildNodeBoxes(
    section: FakeLaidOutSection,
    data: string,
    boxes: BookTextViewportRectEntity[] = [new BookTextViewportRectEntity(10, 5, 50, 25)],
): TextMarkNodeBoxesEntity {
    return new TextMarkNodeBoxesEntity(buildTextNode(section.doc, data), boxes);
}

/** What a paint wrote on one block: each property's last value. */
class WrittenStyle {
    readonly valueByProperty = new Map<string, string>();
    readonly priorities = new Set<string>();

    constructor(block: HTMLElement) {
        const { style } = block;
        const setProperty = style.setProperty.bind(style);
        jest.spyOn(style, 'setProperty').mockImplementation((property, value, priority) => {
            this.valueByProperty.set(property, value!);
            this.priorities.add(priority ?? '');
            setProperty(property, value, priority);
        });
    }

    /** The colour painted by the first layer; null when none is painted. */
    get color(): string | null {
        return /^linear-gradient\((rgba?\([^)]*\)), \1\)/
            .exec(this.valueByProperty.get('background-image') ?? '')?.[1] ?? null;
    }
}

const BLOCK_STYLE = new FakeStyle({ box: new FakeBox(400, 40) });

/** The colour painted behind the text of `<p id="a" class="block tinted">`, [tinted] declaring its own. */
function readPaintedColor(tinted: Partial<FakeStyle>, pageColor: string): string | null {
    const section = layOutPage('<p id="a" class="block tinted">甲乙。</p>', {
        block: BLOCK_STYLE, tinted: new FakeStyle(tinted),
    }, pageColor);
    const written = new WrittenStyle(section.doc.getElementById('a')!);
    new TextMarkBackingDataSource(buildBookTextBlockDataSource())
        .paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')]);
    return written.color;
}

describe('TextMarkBackingDataSource', () => {
    let dataSource: TextMarkBackingDataSource;

    beforeEach(() => {
        dataSource = new TextMarkBackingDataSource(buildBookTextBlockDataSource());
    });

    afterEach(() => {
        jest.restoreAllMocks();
        tearDownLayout();
    });

    describe('the colour', () => {
        it.each<[string, Partial<FakeStyle>, string, string | null]>([
            ['dark text on a light page: the page colour', { color: 'rgb(33, 33, 33)' }, LIGHT_PAGE_COLOR, LIGHT_PAGE_COLOR],
            ['light text on a dark page: the page colour', { color: 'rgb(221, 221, 221)' }, DARK_PAGE_COLOR, DARK_PAGE_COLOR],
            ['a book\'s own light background in a dark theme: the book\'s',
                { color: 'rgb(20, 20, 20)', backgroundColor: 'rgb(255, 250, 205)' }, DARK_PAGE_COLOR, 'rgb(255, 250, 205)'],
            ['a half-transparent background: the page under it',
                { color: BLACK, backgroundColor: 'rgba(0, 0, 0, 0.5)' }, LIGHT_PAGE_COLOR, LIGHT_PAGE_COLOR],
            ['black text on a mid-tone background: white',
                { color: BLACK, backgroundColor: 'rgb(51, 102, 153)' }, LIGHT_PAGE_COLOR, WHITE],
            ['white text on a mid-tone background: black',
                { color: WHITE, backgroundColor: 'rgb(120, 120, 120)' }, LIGHT_PAGE_COLOR, BLACK],
            ['light text the book wrote for a picture, on a light page: black', { color: WHITE }, LIGHT_PAGE_COLOR, BLACK],
            ['no page colour yet: the one the text stands out from', { color: BLACK }, '', WHITE],
            ['fully transparent text: none', { color: 'rgba(0, 0, 0, 0)' }, LIGHT_PAGE_COLOR, null],
            ['a text colour in another notation: none', { color: 'color(display-p3 1 0 0)' }, LIGHT_PAGE_COLOR, null],
        ])('%s', (_label, tinted, pageColor, expected) => {
            // jsdom would drop a notation it does not know, as `getComputedStyle` never does.
            expect(readPaintedColor(tinted, pageColor)).toBe(expected);
        });

        // Black text on these greys, once inverted: 6.69 and 7.34 to 1.
        it.each([
            ['under 7', 'rgb(163, 163, 163)', WHITE],
            ['over 7', 'rgb(169, 169, 169)', 'rgb(169, 169, 169)'],
        ])('a book\'s own background with a contrast %s', (_label, backgroundColor, expected) => {
            expect(readPaintedColor({ color: BLACK, backgroundColor }, LIGHT_PAGE_COLOR)).toBe(expected);
        });

        it('is the nearest ancestor\'s opaque background when the block has none', () => {
            const section = layOutPage(
                '<div class="paper"><p id="a" class="block">甲乙。</p></div>',
                { block: BLOCK_STYLE, paper: new FakeStyle({ backgroundColor: 'rgb(255, 250, 205)' }) },
                DARK_PAGE_COLOR,
            );
            const written = new WrittenStyle(section.doc.getElementById('a')!);

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')]);

            expect(written.color).toBe('rgb(255, 250, 205)');
        });
    });

    describe('the layers', () => {
        it('one per box, at its place in the block but 1 px inside on every side, over the block\'s own background, each !important', () => {
            const section = layOutPage('<p id="a" class="block picture">甲乙。</p>', {
                block: BLOCK_STYLE, picture: new FakeStyle({ backgroundImage: 'url("sky.png")' }),
            });
            section.placedBoxes.set(section.doc.getElementById('a')!, [new FakePageBox(100, 200, 500, 240)]);
            const written = new WrittenStyle(section.doc.getElementById('a')!);

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。', [
                new BookTextViewportRectEntity(110, 200, 490, 220),
                new BookTextViewportRectEntity(100, 220, 150, 240),
            ])]);

            const image = `linear-gradient(${LIGHT_PAGE_COLOR}, ${LIGHT_PAGE_COLOR})`;
            expect(Object.fromEntries(written.valueByProperty)).toEqual({
                'background-image': `${image}, ${image}, url("sky.png")`,
                'background-position': '11px 1px, 1px 21px, 0% 0%',
                'background-size': '378px 18px, 48px 18px, auto',
                'background-repeat': 'no-repeat, no-repeat, repeat',
                'background-origin': 'border-box, border-box, padding-box',
                'background-clip': 'border-box, border-box, border-box',
            });
            expect([...written.priorities]).toEqual(['important']);
        });

        it('a block split by columns: a box in a later column is placed below the parts before it', () => {
            const section = layOutPage('<p id="a">甲乙。</p>');
            section.placedBoxes.set(section.doc.getElementById('a')!, [
                new FakePageBox(0, 500, 300, 600),
                new FakePageBox(400, 0, 700, 80),
                new FakePageBox(800, 0, 1100, 40),
            ]);
            const block = section.doc.getElementById('a')!;
            // The parts put together, which are no scale.
            Object.defineProperties(block, { offsetWidth: { value: 300 }, offsetHeight: { value: 220 } });
            const written = new WrittenStyle(block);

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。', [
                new BookTextViewportRectEntity(0, 580, 300, 600),
                new BookTextViewportRectEntity(410, 10, 600, 30),
                new BookTextViewportRectEntity(800, 0, 900, 20),
            ])]);

            expect(written.valueByProperty.get('background-position')).toBe('1px 81px, 11px 111px, 1px 181px, 0% 0%');
        });

        it('a vertical block split by columns: its parts run on from right to left', () => {
            const section = layOutPage('<p id="a" class="vertical">甲乙。</p>', {
                vertical: new FakeStyle({ writingMode: 'vertical-rl' }),
            });
            section.placedBoxes.set(section.doc.getElementById('a')!, [
                new FakePageBox(0, 0, 100, 300),
                new FakePageBox(320, 400, 400, 700),
                new FakePageBox(360, 800, 400, 1100),
            ]);
            const written = new WrittenStyle(section.doc.getElementById('a')!);

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。', [
                new BookTextViewportRectEntity(0, 10, 20, 300),
                new BookTextViewportRectEntity(380, 400, 400, 700),
                new BookTextViewportRectEntity(360, 800, 380, 900),
            ])]);

            expect(written.valueByProperty.get('background-position')).toBe('121px 11px, 101px 1px, 1px 1px, 0% 0%');
        });

        it.each([
            ['laid out twice as large as shown: twice the px', 800, 80, '22px 12px, 0% 0%', '76px 36px, auto'],
            ['less than 1 px apart, as offsetWidth is rounded: as shown', 400.4, 40.4, '11px 6px, 0% 0%', '38px 18px, auto'],
        ])('a block %s', (_label, width, height, position, size) => {
            const section = layOutPage('<p id="a" class="block">甲乙。</p>', { block: BLOCK_STYLE });
            const block = section.doc.getElementById('a')!;
            Object.defineProperties(block, { offsetWidth: { value: width }, offsetHeight: { value: height } });
            const written = new WrittenStyle(block);

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')]);

            expect(written.valueByProperty.get('background-position')).toBe(position);
            expect(written.valueByProperty.get('background-size')).toBe(size);
        });

        it('a box outside its block gets none, and a block left with none is not touched', () => {
            const section = layOutPage('<p id="a" class="block">甲乙。</p>', { block: BLOCK_STYLE });

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。', [
                new BookTextViewportRectEntity(10, 60, 50, 80),
                new BookTextViewportRectEntity(410, 5, 450, 25),
            ])]);

            expect(section.doc.getElementById('a')!.hasAttribute('style')).toBe(false);
        });

        it('text of an inline element is painted in the block around it, with the text beside it', () => {
            const section = layOutPage('<p id="a" class="block">甲<em id="e" class="inline">乙</em></p>', {
                block: BLOCK_STYLE, inline: new FakeStyle({ display: 'inline' }),
            });
            const written = new WrittenStyle(section.doc.getElementById('a')!);

            dataSource.paint(section.doc, KEY, [
                buildNodeBoxes(section, '甲', [new BookTextViewportRectEntity(0, 0, 10, 20)]),
                buildNodeBoxes(section, '乙', [new BookTextViewportRectEntity(10, 0, 20, 20)]),
            ]);

            expect(written.valueByProperty.get('background-position')).toBe('1px 1px, 11px 1px, 0% 0%');
            expect(section.doc.getElementById('e')!.hasAttribute('style')).toBe(false);
        });

        it('a block laid out 1 px larger than shown is scaled', () => {
            const section = layOutPage('<p id="a" class="block">甲乙。</p>', { block: BLOCK_STYLE });
            const block = section.doc.getElementById('a')!;
            Object.defineProperties(block, { offsetWidth: { value: 401 }, offsetHeight: { value: 41 } });

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')]);

            expect(parseFloat(block.style.backgroundSize)).toBeCloseTo((38 * 401) / 400, 5);
        });

        // The browser paints the body's background over the whole page, and
        // foliate copies it round the page.
        it('text straight under the body gets none', () => {
            const section = layOutPage('甲乙。');
            section.placedBoxes.set(section.doc.body, [new FakePageBox(0, 0, 400, 40)]);

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')]);

            expect(section.doc.body.hasAttribute('style')).toBe(false);
        });

        it('text of a body laid out inline, so straight under the root, gets none', () => {
            const section = layOutPage('甲乙。', { inline: new FakeStyle({ display: 'inline' }) });
            section.doc.body.classList.add('inline');
            const root = section.doc.documentElement;
            section.placedBoxes.set(root, [new FakePageBox(0, 0, 400, 40)]);
            const styleBefore = root.getAttribute('style');

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')]);

            expect(root.getAttribute('style')).toBe(styleBefore);
        });
    });

    // Where a picture could show through, inverted, as a line along the edges.
    describe('the margins it answers', () => {
        const PICTURE = { picture: new FakeStyle({ backgroundImage: 'url("sky.png")' }) };

        /** The margins of [boxes], text of `<p id="a" class="block [className]">` on a picture unless told. */
        function readMargins(
            boxes: BookTextViewportRectEntity[],
            sheet: FakeSheet = PICTURE,
            html: string = '<p id="a" class="block picture">甲乙。</p>',
        ): TextMarkMarginEntity[] {
            const section = layOutPage(html, { block: BLOCK_STYLE, ...sheet });
            return dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。', boxes)]);
        }

        it('on a picture: 2 px along every edge, in the negative of the colour painted', () => {
            expect(readMargins([new BookTextViewportRectEntity(10, 5, 50, 25)])).toEqual([
                new TextMarkMarginEntity(new SharedCssColorEntity(BLACK), [
                    new BookTextViewportRectEntity(10, 5, 50, 7),
                    new BookTextViewportRectEntity(10, 7, 12, 23),
                    new BookTextViewportRectEntity(48, 7, 50, 23),
                    new BookTextViewportRectEntity(10, 23, 50, 25),
                ]),
            ]);
        });

        it('a box reaching out of its block: what is outside, and half a px inside', () => {
            expect(readMargins([new BookTextViewportRectEntity(-3, -3, 403, 43)])[0].boxes).toEqual([
                new BookTextViewportRectEntity(-3, -3, 403, 0.5),
                new BookTextViewportRectEntity(-3, 0.5, 0.5, 39.5),
                new BookTextViewportRectEntity(399.5, 0.5, 403, 39.5),
                new BookTextViewportRectEntity(-3, 39.5, 403, 43),
            ]);
        });

        it('two boxes reaching into each other: none between them', () => {
            const margins = readMargins([
                new BookTextViewportRectEntity(10, 5, 50, 25),
                new BookTextViewportRectEntity(44, 5, 90, 25),
            ]);

            expect(margins).toHaveLength(2);
            margins.flatMap(({ boxes }) => boxes).forEach((box) => {
                expect(box.hasOverlapWith(new DOMRect(12, 7, 76, 16))).toBe(false);
            });
        });

        it('a box nothing is painted behind: nothing is filled over it, by a neighbour neither', () => {
            const outside = new BookTextViewportRectEntity(10, 40, 50, 60);

            const margins = readMargins([new BookTextViewportRectEntity(10, 20, 50, 43), outside]);

            expect(margins).toHaveLength(1);
            margins[0].boxes.forEach((box) => {
                expect(box.hasOverlapWith(new DOMRect(10, 40, 40, 20))).toBe(false);
            });
        });

        it.each<[string, FakeSheet, string, boolean]>([
            ['on a plain page: none', {}, '<p id="a" class="block">甲乙。</p>', false],
            ['on a book\'s own colour: none', { picture: new FakeStyle({ backgroundColor: 'rgb(255, 250, 205)' }) },
                '<p id="a" class="block picture">甲乙。</p>', false],
            ['on a colour over a picture: none', { ...PICTURE, paper: new FakeStyle({ backgroundColor: 'rgb(255, 250, 205)' }) },
                '<div class="picture"><p id="a" class="block paper">甲乙。</p></div>', false],
            ['on a colour with a picture over it: some',
                { picture: new FakeStyle({ backgroundImage: 'url("sky.png")', backgroundColor: 'rgb(255, 250, 205)' }) },
                '<p id="a" class="block picture">甲乙。</p>', true],
            ['on a mid-tone colour, black or white painted over it: some',
                { picture: new FakeStyle({ backgroundColor: 'rgb(51, 102, 153)' }) }, '<p id="a" class="block picture">甲乙。</p>', true],
            ['over an <img> of the page: some', { image: new FakeStyle({ box: new FakeBox(40, 40) }) },
                '<img class="image"/><p id="a" class="block">甲乙。</p>', true],
            ['an <img> elsewhere on the page: none', { image: new FakeStyle({ box: new FakeBox(40, 40, 300) }) },
                '<img class="image"/><p id="a" class="block">甲乙。</p>', false],
        ])('%s', (_label, sheet, html, hasMargins) => {
            expect(readMargins([new BookTextViewportRectEntity(10, 5, 50, 25)], sheet, html).length > 0).toBe(hasMargins);
        });

        it('of two lines, one over an <img>: some for both', () => {
            const margins = readMargins(
                [new BookTextViewportRectEntity(10, 0, 50, 15), new BookTextViewportRectEntity(10, 20, 50, 35)],
                { image: new FakeStyle({ box: new FakeBox(40, 18) }) },
                '<img class="image"/><p id="a" class="block">甲乙。</p>',
            );

            expect(margins).toHaveLength(2);
        });

        it('with no page colour yet: some, as white or black is painted over whatever is there', () => {
            const section = layOutPage('<p id="a" class="block">甲乙。</p>', { block: BLOCK_STYLE }, '');

            expect(dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')])).toHaveLength(1);
        });
    });

    describe('painting again and erasing', () => {
        const BLOCK_HTML = '<p id="a" class="block" style="color: red; background-color: blue">甲乙。</p>'
            + '<p id="b" class="block">丙丁。</p>';

        it('erasing puts the book\'s style attribute back as written, and takes off one it did not write', () => {
            const section = layOutPage(BLOCK_HTML, { block: BLOCK_STYLE });
            const blocks = ['a', 'b'].map((id) => section.doc.getElementById(id)!);
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。'), buildNodeBoxes(section, '丙丁。')]);
            const stylesWhilePainted = blocks.map((block) => block.getAttribute('style'));

            dataSource.erase(section.doc, KEY);

            stylesWhilePainted.forEach((style) => expect(style).toContain('linear-gradient'));
            expect(blocks.map((block) => block.getAttribute('style'))).toEqual(['color: red; background-color: blue;', null]);
        });

        it.each([
            'background-image: url("a.png"); background-position: 3px 4px;',
            // Said with a variable, it can be read from the shorthand alone.
            'background: var(--paper);',
        ])('erasing puts back the picture the block has by its own `style`: %s', (style) => {
            const section = layOutPage(`<p id="a" class="block" style='${style}'>甲乙。</p>`, { block: BLOCK_STYLE });
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')]);

            // As a browser does with a shorthand once a part of it is written; jsdom doesn't.
            section.doc.getElementById('a')!.style.removeProperty('background');

            dataSource.erase(section.doc, KEY);

            expect(section.doc.getElementById('a')!.getAttribute('style')).toBe(style);
        });

        it('a background the block got between two marks is the one put back', () => {
            const section = layOutPage(BLOCK_HTML, { block: BLOCK_STYLE });
            const block = section.doc.getElementById('b')!;
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '丙丁。')]);
            dataSource.erase(section.doc, KEY);
            block.style.backgroundPosition = '5px 6px';

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '丙丁。')]);
            dataSource.erase(section.doc, KEY);

            expect(block.getAttribute('style')).toBe('background-position: 5px 6px;');
        });

        it('painting a key again replaces what it painted, in the block it left too', () => {
            const section = layOutPage(BLOCK_HTML, { block: BLOCK_STYLE });
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')]);

            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '丙丁。')]);
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '丙丁。')]);

            expect(section.doc.getElementById('a')!.getAttribute('style')).toBe('color: red; background-color: blue;');
            expect(section.doc.getElementById('b')!.style.backgroundImage.match(/linear-gradient/g)).toHaveLength(1);
        });

        it('two keys in one block: each is taken off alone, and the style comes back after the last', () => {
            const section = layOutPage(BLOCK_HTML, { block: BLOCK_STYLE });
            const block = section.doc.getElementById('b')!;
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '丙丁。')]);
            dataSource.paint(section.doc, OTHER_KEY, [buildNodeBoxes(section, '丙丁。', [new BookTextViewportRectEntity(60, 5, 90, 25)])]);
            const bothSize = block.style.backgroundSize;

            dataSource.erase(section.doc, KEY);
            const otherSize = block.style.backgroundSize;
            dataSource.erase(section.doc, OTHER_KEY);

            expect([bothSize, otherSize]).toEqual(['38px 18px, 28px 18px, auto', '28px 18px, auto']);
            expect(block.hasAttribute('style')).toBe(false);
        });

        it('two keys in two blocks: painting or erasing one does not touch the other\'s', () => {
            const section = layOutPage(BLOCK_HTML, { block: BLOCK_STYLE });
            const [a, b] = ['a', 'b'].map((id) => section.doc.getElementById(id)!);
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '丙丁。')]);
            const observer = new MutationObserver(() => undefined);
            observer.observe(b, { attributes: true });

            dataSource.paint(section.doc, OTHER_KEY, [buildNodeBoxes(section, '甲乙。')]);
            const size = a.style.backgroundSize;
            dataSource.erase(section.doc, OTHER_KEY);

            expect(size).toBe('38px 18px, auto');
            expect(observer.takeRecords()).toEqual([]);
        });

        it('a style the book writes between two marks is the one put back after the second', () => {
            const section = layOutPage(BLOCK_HTML, { block: BLOCK_STYLE });
            const block = section.doc.getElementById('b')!;
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '丙丁。')]);
            dataSource.erase(section.doc, KEY);
            block.setAttribute('style', 'color: green');
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '丙丁。')]);

            dataSource.erase(section.doc, KEY);

            expect(block.getAttribute('style')).toBe('color: green;');
        });

        it('what other code wrote while the mark was there stays', () => {
            const section = layOutPage(BLOCK_HTML, { block: BLOCK_STYLE });
            const block = section.doc.getElementById('a')!;
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')]);
            block.style.fontSize = '9px';

            dataSource.erase(section.doc, KEY);

            expect(block.getAttribute('style')).toBe('color: red; background-color: blue; font-size: 9px;');
        });

        it('a background of the book comes back with its priority', () => {
            const section = layOutPage('<p id="a" class="block" style="background-repeat: repeat-x !important">甲乙。</p>', { block: BLOCK_STYLE });
            const block = section.doc.getElementById('a')!;
            dataSource.paint(section.doc, KEY, [buildNodeBoxes(section, '甲乙。')]);

            // jsdom drops the priority of this one, so it's read where it's set.
            const setProperty = jest.spyOn(block.style, 'setProperty');

            dataSource.erase(section.doc, KEY);

            expect(setProperty.mock.calls).toEqual([['background-repeat', 'repeat-x', 'important']]);
        });

        it('erasing one document leaves another\'s, and one never painted is left alone', () => {
            const painted = layOutPage(BLOCK_HTML, { block: BLOCK_STYLE });
            const neverPainted = layOutPage(BLOCK_HTML, { block: BLOCK_STYLE });
            dataSource.paint(painted.doc, KEY, [buildNodeBoxes(painted, '丙丁。')]);

            dataSource.erase(neverPainted.doc, KEY);

            expect(painted.doc.getElementById('b')!.style.backgroundImage).toContain('linear-gradient');
            expect(neverPainted.doc.getElementById('b')!.hasAttribute('style')).toBe(false);
        });
    });
});
