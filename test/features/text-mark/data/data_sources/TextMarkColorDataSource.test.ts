import { BookTextBackdropDataSource } from '@src/core/book-text/data/data_sources/BookTextBackdropDataSource';
import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';
import type { TextMarkColorDataSource } from '@src/features/text-mark/data/data_sources/TextMarkColorDataSource';

import { FakeLayoutOptions, FakeStyle, layOut, tearDownLayout, type FakeSheet } from '../../../../support/FakeLayout';
import { buildTextMarkColorDataSource } from '../../../../support/TextMarkParts';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const YELLOW = '#ffeb3b';
const DARK_PAGE = 'rgba(18.0, 18.0, 18.0, 1.0)';
const LIGHT_PAGE = 'rgba(251.0, 249.0, 248.0, 1.0)';

/** Yellow at its usual strength over the dark page, screened, and over the light one, multiplied. */
const YELLOW_ON_DARK = 'rgb(89.10, 83.10, 30.30)';
const YELLOW_ON_LIGHT = 'rgb(252.20, 244.80, 191.30)';

const LIGHT_BOX = new FakeStyle({ backgroundColor: 'rgb(255, 244, 231)', color: 'rgb(0, 0, 0)' });

/** A shape that tells the text it was drawn for; a line is stroked when [isStroked]. */
function drawShape(stretch: Range, isStroked: boolean = false): SVGElement {
    const shape = document.createElementNS(SVG_NAMESPACE, 'g');
    shape.setAttribute('fill', isStroked ? 'none' : 'black');
    shape.dataset.text = stretch.toString();
    return shape;
}

/** Every shape in [drawing]: its text and its colour, and how it blends. */
function listShapes(drawing: SVGElement): string[][] {
    const shapes = drawing.dataset.text === undefined ? Array.from(drawing.children) as SVGElement[] : [drawing];
    return shapes.map((shape) => [
        shape.dataset.text!, shape.getAttribute('fill')!, shape.style.getPropertyValue('mix-blend-mode'),
    ]);
}

describe('TextMarkColorDataSource', () => {
    let dataSource: TextMarkColorDataSource;

    function setPage(color: string): void {
        document.documentElement.style.setProperty('--reader-page-color', color);
    }

    /** A section of [html], its text light unless [sheet] says otherwise. */
    function layOutText(html: string, sheet: FakeSheet = {}): Document {
        return layOut(
            `<div class="light">${html}</div>`,
            { light: new FakeStyle({ color: 'rgb(230, 230, 230)' }), ...sheet },
            FakeLayoutOptions.buildFlowingText(),
        ).doc;
    }

    function selectContents(doc: Document, selector: string = 'body'): Range {
        const range = doc.createRange();
        range.selectNodeContents(doc.querySelector(selector)!);
        return range;
    }

    function drawYellow(range: Range): SVGElement {
        return dataSource.drawFills(range, () => YELLOW, (stretch) => drawShape(stretch));
    }

    beforeEach(() => {
        dataSource = buildTextMarkColorDataSource();
        setPage(DARK_PAGE);
    });

    afterEach(() => {
        jest.restoreAllMocks();
        document.documentElement.removeAttribute('style');
        tearDownLayout();
    });

    describe('a fill', () => {
        it('is blended by the page and the text, at full opacity', () => {
            const drawing = drawYellow(selectContents(layOutText('<p>甲乙</p>')));

            expect(listShapes(drawing)).toEqual([['甲乙', YELLOW_ON_DARK, 'screen']]);
            expect(drawing.style.opacity).toBe('1');
        });

        it('goes by white before the page is known', () => {
            document.documentElement.removeAttribute('style');
            const doc = layOutText('<p class="dark">甲</p>', { dark: new FakeStyle({ color: 'rgb(0, 0, 0)' }) });

            expect(listShapes(drawYellow(selectContents(doc)))).toEqual([['甲', 'rgb(255.00, 249.00, 196.20)', 'multiply']]);
        });

        it.each([
            ['a colour written another way', 'color(srgb 1 1 0)'],
            ['a fully transparent colour', 'rgba(1, 2, 3, 0)'],
        ])('of %s is left as it was drawn', (_name, color) => {
            const drawing = dataSource.drawFills(
                selectContents(layOutText('甲')), () => color, (stretch) => drawShape(stretch),
            );

            expect(listShapes(drawing)).toEqual([['甲', 'black', '']]);
        });

        it.each([
            ['written another way', 'color(srgb 0 0 0)'],
            ['transparent', 'rgba(0, 0, 0, 0)'],
        ])('leaves out text %s', (_name, color) => {
            const doc = layOutText('<b class="odd">乙</b>甲', { odd: new FakeStyle({ color }) });

            expect(listShapes(drawYellow(selectContents(doc)))).toEqual([['乙甲', YELLOW_ON_DARK, 'screen']]);
        });

        it('keeps every text of the stretch readable', () => {
            const doc = layOutText('甲<b class="grey">乙</b>', { grey: new FakeStyle({ color: 'rgb(130, 130, 130)' }) });

            const [[text, color]] = listShapes(drawYellow(selectContents(doc)));

            expect(text).toBe('甲乙');
            expect(color).not.toBe(YELLOW_ON_DARK);
        });

        it('is drawn in a document whose frame is gone', () => {
            const gone = document.implementation.createHTMLDocument();
            gone.body.textContent = '甲';

            expect(listShapes(drawYellow(selectContents(gone)))).toEqual([['甲', expect.any(String), 'screen']]);
        });

        it('blends with the page where the frame paints it too, as it does while a negative is drawn', () => {
            const doc = layOutText('甲');
            const frame = doc.defaultView!.frameElement as HTMLElement;

            frame.style.backgroundColor = 'var(--reader-page-color)';
            const [[, color]] = listShapes(drawYellow(selectContents(doc)));
            frame.style.backgroundColor = '';

            // Screened over the page it gives what it is alone where nothing is painted.
            const shown = color.match(/[\d.]+/g)!.map((fill) => 255 - ((255 - 18) * (255 - Number(fill))) / 255);
            const expected = YELLOW_ON_DARK.match(/[\d.]+/g)!.map(Number);
            shown.forEach((channel, i) => expect(channel).toBeCloseTo(expected[i], 1));
        });

        it('is one for text with no background between, across elements', () => {
            const doc = layOutText('<p>甲<b>乙</b></p><p> </p><p>丙</p>');

            expect(listShapes(drawYellow(selectContents(doc))).map(([text]) => text)).toEqual(['甲乙 丙']);
        });

        it('goes by the picture the page has under the text, apart from the text beside it', () => {
            const doc = layOutText('<p>甲</p><p class="over">乙</p><img>', { over: new FakeStyle({ color: 'rgb(0, 0, 0)' }) });
            const [beside, over] = Array.from(doc.querySelectorAll('p'));
            jest.spyOn(BookTextBackdropDataSource.prototype, 'findBackdropAt').mockImplementation((element, findBox) => {
                expect(findBox()).toMatchObject({ width: expect.any(Number) });
                expect([beside, over]).toContain(element);
                return new SharedCssColorEntity(element === over ? 'rgb(255, 255, 255)' : 'rgba(0, 0, 0, 0)');
            });

            const drawing = drawYellow(selectContents(doc));

            expect(listShapes(drawing).map(([text, , blend]) => [text, blend])).toEqual([['甲', 'screen'], ['乙', 'multiply']]);
            expect(listShapes(drawing)[0][1]).toBe(YELLOW_ON_DARK);
        });

        it('is drawn apart over each background, from text to text', () => {
            const doc = layOutText('<p>甲</p><p class="box">乙<b>丙</b></p>丁<p class="box">戊</p>', { box: LIGHT_BOX });

            const drawing = drawYellow(selectContents(doc));

            expect(drawing.localName).toBe('g');
            const shapes = listShapes(drawing);
            expect(shapes.map(([text, , blend]) => [text, blend])).toEqual([
                ['甲', 'screen'], ['乙丙', 'multiply'], ['丁', 'screen'], ['戊', 'multiply'],
            ]);
            expect(shapes[0][1]).toBe(YELLOW_ON_DARK);
            expect(shapes[1][1]).toBe(shapes[3][1]);
        });

        it('takes blank text between two blocks for no text of its own', () => {
            const doc = layOutText('<p class="box">乙</p> <p class="box">丙</p>', { box: LIGHT_BOX });

            expect(listShapes(drawYellow(selectContents(doc))).map(([text]) => text)).toEqual(['乙 丙']);
        });

        it('reads no text after the range', () => {
            const doc = layOutText('<p>甲</p>'.repeat(50));
            const comparePoint = jest.spyOn(doc.defaultView!.Range.prototype, 'comparePoint');

            const range = selectContents(doc, 'p');
            range.setEnd(doc.querySelectorAll('p')[1], 1);

            drawYellow(range);

            // The two in it, and the one that ends the search.
            expect(new Set(comparePoint.mock.calls.map(([node]) => node)).size).toBe(3);
            comparePoint.mockRestore();
        });

        it('keeps to the range, which may start and end inside a text, and leaves it as it was', () => {
            const doc = layOutText('<p>甲乙</p><p class="box">丙丁</p><p>戊己</p>', { box: LIGHT_BOX });
            const [first, second] = Array.from(doc.querySelectorAll('p')).map((p) => p.firstChild!);
            const range = doc.createRange();
            range.setStart(first, 1);
            range.setEnd(second, 1);

            expect(listShapes(drawYellow(range)).map(([text]) => text)).toEqual(['乙', '丙']);
            expect([range.startContainer, range.startOffset, range.endContainer, range.endOffset])
                .toEqual([first, 1, second, 1]);
        });

        it('of a range between elements takes the text between, not before or after', () => {
            const doc = layOutText('<p class="box">甲</p><p>乙</p><p class="box">丙</p>', { box: LIGHT_BOX });
            const range = doc.createRange();
            range.setStart(doc.querySelector('.light')!, 1);
            range.setEnd(doc.querySelector('.light')!, 2);

            expect(listShapes(drawYellow(range))).toEqual([['乙', YELLOW_ON_DARK, 'screen']]);
        });

        it('of a range with no text goes by the element it starts in', () => {
            const doc = layOutText('<p class="box"><img></p>', { box: LIGHT_BOX });
            const inElement = selectContents(doc, 'p');
            const inBlank = doc.createRange();
            doc.querySelector('p')!.append(' ');
            inBlank.selectNodeContents(doc.querySelector('p')!.lastChild!);
            doc.elementsFromPoint = (): Element[] => [];

            expect([inElement, inBlank].map((range) => listShapes(drawYellow(range))[0][2])).toEqual(['multiply', 'multiply']);
        });
    });

    describe('a line', () => {
        it('is coloured where it is drawn: stroked or filled, and not blended', () => {
            setPage(LIGHT_PAGE);
            const range = selectContents(layOutText('甲'));

            const stroked = dataSource.drawLines(range, () => YELLOW, (stretch) => drawShape(stretch, true));
            const filled = dataSource.drawLines(range, () => YELLOW, (stretch) => drawShape(stretch));

            expect(stroked.getAttribute('fill')).toBe('none');
            expect(stroked.getAttribute('stroke')).toMatch(/^rgb\(/);
            expect(filled.getAttribute('fill')).toBe(stroked.getAttribute('stroke'));
            expect(filled.hasAttribute('stroke')).toBe(false);
            expect(filled.style.cssText).toBe('');
        });

        it('keeps its colour where that can be made out', () => {
            const line = dataSource.drawLines(selectContents(layOutText('甲')), () => YELLOW, (stretch) => drawShape(stretch));

            expect(line.getAttribute('fill')).toBe(YELLOW);
        });

        it('at boxes goes by the element in the middle of the first that isn\'t empty', () => {
            const doc = layOutText('<p class="box">甲</p>', { box: LIGHT_BOX });
            const elementFromPoint = jest.fn(() => doc.querySelector('p'));
            doc.elementFromPoint = elementFromPoint;
            const shape = document.createElementNS(SVG_NAMESPACE, 'g');
            shape.setAttribute('fill', 'none');
            const findBackdropAt = jest.spyOn(BookTextBackdropDataSource.prototype, 'findBackdropAt');

            const line = dataSource.colorLineAt(
                shape, doc,
                [new DOMRect(0, 20, 0, 40), new DOMRect(0, 20, 30, 0), new DOMRect(10, 20, 30, 40), new DOMRect(0, 0, 1, 1)],
                () => YELLOW,
            );

            expect(line).toBe(shape);
            expect(elementFromPoint.mock.calls).toEqual([[25, 40]]);
            expect(findBackdropAt.mock.calls[0][1]()).toEqual(new DOMRect(10, 20, 30, 40));
            expect(line.getAttribute('stroke')).not.toBe(YELLOW);
        });

        it.each<[string, DOMRect[]]>([
            ['no box', []],
            ['a box off the page', [new DOMRect(-10, 0, 1, 1)]],
        ])('at %s goes by the body', (_name, boxes) => {
            const doc = layOutText('甲');
            doc.elementFromPoint = (): null => null;

            const line = dataSource.colorLineAt(drawShape(selectContents(doc), true), doc, boxes, () => YELLOW);

            expect(line.getAttribute('stroke')).toBe(YELLOW);
        });
    });

    it('recolorShapes colours every shape in the overlays again, by the page, the text and the mark\'s colour of now', () => {
        const sheet: FakeSheet = { text: new FakeStyle({ color: 'rgb(230, 230, 230)' }) };
        const range = selectContents(layOutText('<p class="text">甲</p>', sheet));
        let lineColor = '#ff0000';
        const overlays = [drawYellow(range), dataSource.drawLines(range, () => lineColor, (stretch) => drawShape(stretch))]
            .map((drawing) => {
                const overlay = document.createElementNS(SVG_NAMESPACE, 'svg');
                overlay.append(drawing, document.createElementNS(SVG_NAMESPACE, 'rect'));
                return overlay;
            });

        setPage(LIGHT_PAGE);
        sheet.text.color = 'rgb(28, 28, 27)';
        lineColor = '#0000ff';
        dataSource.recolorShapes(overlays);

        expect(overlays.map((overlay) => overlay.firstElementChild!.getAttribute('fill')))
            .toEqual([YELLOW_ON_LIGHT, '#0000ff']);
        expect(overlays.map((overlay) => overlay.lastElementChild!.attributes)).toEqual([expect.objectContaining({ length: 0 }), expect.objectContaining({ length: 0 })]);
    });
});
