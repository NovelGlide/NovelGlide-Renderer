import { Overlayer } from '@foliate/overlayer.js';

import { FakeLayoutOptions, layOut, tearDownLayout } from '../../../../support/FakeLayout';
import { FakeOverlayer } from '../../../../support/FakeOverlayer';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

const RED = '#ff0000';
const BOX = new DOMRect(5, 6, 70, 80);
// foliate's boxes of the whole range, which a mark over a stretch of it doesn't use.
const FOLIATE_BOXES = [new DOMRect(0, 0, 999, 999)];

describe('TextMarkColorRepositoryImpl', () => {
    const repository = buildTextMarkColorRepository();
    let range: Range;

    /** The width of each `rect` in [drawing]. */
    function listWidths(drawing: Element): number[] {
        return Array.from(drawing.querySelectorAll('rect')).map((rect) => Number(rect.getAttribute('width')));
    }

    beforeEach(() => {
        const { doc } = layOut('<p>甲乙</p>', {}, FakeLayoutOptions.buildFlowingText());
        range = doc.createRange();
        range.selectNodeContents(doc.querySelector('p')!);
    });

    afterEach(() => tearDownLayout());

    it('a fill is over the text\'s own boxes, or over those it is told to find', () => {
        const ownWidths = Array.from(range.getClientRects()).map(({ width }) => width);

        const own = repository.buildFillDrawFn(range, RED)(FOLIATE_BOXES as never, {}) as Element;
        const findBoxes = jest.fn(() => [BOX]);
        const found = repository.buildFillDrawFn(range, RED, findBoxes)(FOLIATE_BOXES as never, {}) as Element;

        expect(ownWidths.length).toBeGreaterThan(0);
        expect([listWidths(own), listWidths(found)]).toEqual([ownWidths, [70]]);
        expect(findBoxes).toHaveBeenCalledWith(range);
        expect((found as SVGElement).style.getPropertyValue('mix-blend-mode')).toBe('multiply');
    });

    it('a line is drawn by the function it is given, along the text\'s own boxes or those it is told to find', () => {
        const ownWidths = Array.from(range.getClientRects()).map(({ width }) => width);
        const options = { width: 7 };

        const own = repository.buildLineDrawFn(range, RED, Overlayer.underline)(FOLIATE_BOXES as never, options) as Element;
        const found = repository.buildLineDrawFn(range, RED, Overlayer.underline, () => [BOX])(
            FOLIATE_BOXES as never, options,
        ) as Element;

        expect([listWidths(own), listWidths(found)]).toEqual([ownWidths, [70]]);
        expect(found.querySelector('rect')!.getAttribute('height')).toBe('7');
        expect(found.getAttribute('fill')).toBe(RED);
        expect((found as SVGElement).style.getPropertyValue('mix-blend-mode')).toBe('');
    });

    it('a line at boxes is drawn at those foliate gives, in the document of that moment', () => {
        const doc = range.startContainer.ownerDocument!;
        doc.elementFromPoint = jest.fn(() => null);

        const line = repository.buildLineDrawFnAtBoxes(() => doc, RED, Overlayer.outline)([BOX] as never, { width: 9 }) as Element;

        expect(doc.elementFromPoint).toHaveBeenCalledWith(40, 46);
        expect(line.querySelectorAll('rect')).toHaveLength(1);
        expect([line.getAttribute('stroke'), line.getAttribute('stroke-width')]).toEqual([RED, '9']);
    });

    it('recolorBeforeNextPaint waits for the next frame', () => {
        const request = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);
        const recolor = jest.fn();

        repository.recolorBeforeNextPaint(recolor);

        expect(recolor).not.toHaveBeenCalled();
        request.mock.calls[0][0](0);
        expect(recolor.mock.calls).toEqual([[]]);
        request.mockRestore();
    });

    it('recolorMarks colours the marks on the overlayers again', () => {
        const overlayer = new FakeOverlayer();
        const mark = repository.buildFillDrawFn(range, RED)(FOLIATE_BOXES as never, {}) as Element;
        overlayer.element.append(mark);
        const color = mark.getAttribute('fill');
        mark.setAttribute('fill', 'none');

        repository.recolorMarks([overlayer as never]);

        expect(mark.getAttribute('fill')).toBe(color);
    });
});
