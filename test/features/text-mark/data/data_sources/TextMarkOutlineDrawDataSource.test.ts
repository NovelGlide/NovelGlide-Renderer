import { TextMarkOutlineDrawDataSource } from '@src/features/text-mark/data/data_sources/TextMarkOutlineDrawDataSource';
import { TextMarkTextBoxDataSource } from '@src/features/text-mark/data/data_sources/TextMarkTextBoxDataSource';

import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';
import {
    FakeLayoutOptions, FakePageBox, layOut, listTextNodesOf, tearDownLayout, type FakeSheet, FakeStyle,
} from '../../../../support/FakeLayout';
import { FakeReadingAidService } from '../../../../support/FakeReadingAidService';

/**
 * `TextMarkOutlineDrawDataSource` frames the text of a range, one frame per
 * line however many text nodes the line is made of. Each text node is placed
 * by hand here, as a browser would lay it out; a frame's line runs 1 px
 * outside the text.
 */
describe('TextMarkOutlineDrawDataSource', () => {
    const dataSource = new TextMarkOutlineDrawDataSource(
        new TextMarkTextBoxDataSource(buildBookTextBlockDataSource()),
    );

    afterEach(() => tearDownLayout());

    /** The frames over the whole of `#a` in [html], as `[left, top, right, bottom]` of the framed text. */
    function drawFrames(
        html: string,
        boxesByNode: readonly (readonly FakePageBox[])[],
        sheet: FakeSheet = {},
        isVertical: boolean = false,
        readingAid: FakeReadingAidService = new FakeReadingAidService(),
    ): number[][] {
        const section = layOut(html, sheet, FakeLayoutOptions.buildFlowingText());
        const { doc } = section;
        doc.body.classList.toggle('vertical', isVertical);
        listTextNodesOf(doc).forEach((node, index) => {
            section.placedBoxes.set(node, [...boxesByNode[index]]);
        });
        const range = doc.createRange();
        range.selectNodeContents(doc.querySelector('#a')!);

        const group = dataSource.draw(range, readingAid as never, '--outline');

        expect(group.getAttribute('fill')).toBe('none');
        expect(group.getAttribute('stroke-width')).toBe('2');
        expect(group.style.getPropertyValue('stroke')).toBe('var(--outline, currentColor)');
        return Array.from(group.children).map((frame) => {
            expect(frame.getAttribute('rx')).toBe('4');
            const [x, y, width, height] = ['x', 'y', 'width', 'height']
                .map((name) => Number(frame.getAttribute(name)));
            return [x + 1, y + 1, x + width - 1, y + height - 1];
        });
    }

    it('text wrapped over three lines gets one frame per line', () => {
        expect(drawFrames('<p id="a">甲乙丙</p>', [[
            new FakePageBox(50, 0, 100, 20), new FakePageBox(0, 30, 100, 50), new FakePageBox(0, 60, 40, 80),
        ]])).toEqual([[50, 0, 100, 20], [0, 30, 100, 50], [0, 60, 40, 80]]);
    });

    it('a line of plain, bold and small text gets one frame round them all', () => {
        expect(drawFrames('<p id="a">甲<b>乙</b><small>丙</small></p>', [
            [new FakePageBox(0, 0, 20, 20)], [new FakePageBox(20, -2, 40, 20)], [new FakePageBox(40, 8, 50, 20)],
        ])).toEqual([[0, -2, 50, 20]]);
    });

    it('the same line of the next column gets a frame of its own', () => {
        expect(drawFrames('<p id="a">甲<b>乙</b></p>', [
            [new FakePageBox(0, 0, 20, 20)], [new FakePageBox(300, 0, 320, 20)],
        ])).toEqual([[0, 0, 20, 20], [300, 0, 320, 20]]);
    });

    it('vertical text gets one frame per column of characters', () => {
        expect(drawFrames('<p id="a">甲<b>乙</b><i>丙</i></p>', [
            [new FakePageBox(100, 0, 120, 50)], [new FakePageBox(100, 50, 120, 90)], [new FakePageBox(60, 0, 80, 40)],
        ], { vertical: new FakeStyle({ writingMode: 'vertical-rl' }) }, true)).toEqual([
            [100, 0, 120, 90], [60, 0, 80, 40],
        ]);
    });

    it('vertical text further down the same column gets a frame of its own', () => {
        expect(drawFrames('<p id="a">甲<b>乙</b></p>', [
            [new FakePageBox(100, 0, 120, 20)], [new FakePageBox(100, 120, 120, 140)],
        ], { vertical: new FakeStyle({ writingMode: 'vertical-rl' }) }, true)).toEqual([
            [100, 0, 120, 20], [100, 120, 120, 140],
        ]);
    });

    it.each([
        ['small text at the foot of the line', [20, 11, 30, 20], 1],
        ['small text a little way off', [35, 10, 45, 20], 1],
        ['text a whole line height away', [40, 0, 60, 20], 2],
        ['text only half at the line\'s height', [20, 10, 40, 30], 2],
    ])('%s: %j after a line 20 px high makes %i', (_label, [left, top, right, bottom], frameCount) => {
        // Down the page, so a line's place can't pass for its height.
        expect(drawFrames('<p id="a">甲<b>乙</b></p>', [
            [new FakePageBox(0, 100, 20, 120)],
            [new FakePageBox(left, 100 + top, right, 100 + bottom)],
        ])).toHaveLength(frameCount);
    });

    it('a frame reaches round the zhuyin the reading aid draws beside the text', () => {
        const zhuyin = new FakeReadingAidService(true);
        zhuyin.findZhuyinColumnBox = (box) => new DOMRect(box.right, box.top, 7, box.height);

        expect(drawFrames('<p id="a">甲</p>', [[new FakePageBox(0, 0, 20, 20)]], {}, false, zhuyin))
            .toEqual([[0, 0, 27, 20]]);
    });

    it('a ruby reading the book writes is left out of the frame', () => {
        expect(drawFrames('<p id="a"><ruby>漢<rt>かん</rt></ruby></p>', [
            [new FakePageBox(0, 20, 20, 40)], [new FakePageBox(0, 10, 20, 20)],
        ])).toEqual([[0, 20, 20, 40]]);
    });
});
