import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';
import { FakeCfiReaderRepository } from '../../../../support/FakeCfiReaderRepository';
import { HighlightDocumentRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightDocumentRepositoryImpl';
import { HighlightHostRepositoryImpl } from '@src/features/highlight/data/repositories/HighlightHostRepositoryImpl';
import { HighlightService } from '@src/features/highlight/domain/services/HighlightService';
import { TextMarkLayerEnum } from '@src/features/text-mark/domain/entities/TextMarkLayerEnum';
import { TextMarkStyleEnum } from '@src/features/text-mark/domain/entities/TextMarkStyleEnum';
import type { TextMarkRangeEntity } from '@src/features/text-mark/domain/entities/TextMarkRangeEntity';

import { FakeAnnotationReaderRepository, FakeAnnotationView } from '../../../../support/FakeAnnotationView';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLayoutOptions, layOut, tearDownLayout } from '../../../../support/FakeLayout';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { FakeLookupState } from '../../../../support/FakeLookupState';
import { FakeTextMarkService } from '../../../../support/FakeTextMarkService';
import { readWireOf } from '../../../../support/WireJson';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

/**
 * `HighlightService` while the reader edits highlights: which highlight a tap
 * is on is told to Flutter, and the one Flutter picks is framed. The section
 * is laid out by the fake layout: characters 10 px wide, one line of text.
 */

/** The section the highlights are in; its characters are 10 px wide from the left edge. */
const SECTION_INDEX = 2;
const SECTION_HTML = '<p>零一二三四五六七八九</p><p>甲<a href="x">乙</a><img></p>';

/** The highlight over characters [start] to [end] of the first line. A CFI here is the offset itself. */
function buildHighlight(id: string, start: number, end: number, color: string = 'yellow'): object {
    return { id, cfi: `${start}@${id}`, endCfi: `${end}@${id}`, color, style: 'highlight' };
}

describe('HighlightService: editing highlights', () => {
    let channel: FakeFlutterChannelDataSource;
    let view: FakeAnnotationView;
    let lookup: FakeLookupState;
    let textMarkService: FakeTextMarkService;
    let doc: Document;
    let service: HighlightService;

    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        channel = new FakeFlutterChannelDataSource();
        doc = layOut(SECTION_HTML, {}, FakeLayoutOptions.buildFlowingText()).doc;
        view = new FakeAnnotationView();
        view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, SECTION_INDEX)]);
        view.resolveNavigation.mockImplementation((cfi: string) => ({
            index: cfi.endsWith('elsewhere') ? SECTION_INDEX + 1 : SECTION_INDEX,
            anchor: (target: Document) => {
                const range = target.createRange();
                range.setStart(target.querySelector('p')!.firstChild!, parseInt(cfi, 10));
                return range;
            },
        }));
        lookup = new FakeLookupState();
        textMarkService = new FakeTextMarkService();
        service = new HighlightService(
            new HighlightDocumentRepositoryImpl(new FakeCfiReaderRepository() as never, buildBookTextBlockDataSource(), buildTextMarkColorRepository()),
            new HighlightHostRepositoryImpl(channel),
            new FakeAnnotationReaderRepository(view) as never,
            lookup as never,
            textMarkService,
        );
        // Every load attaches; a document attached twice still answers a tap once.
        service.attachTapListener(doc);
        service.attachTapListener(doc);
    });

    afterEach(() => {
        tearDownLayout();
        jest.restoreAllMocks();
    });

    /** Taps [target] at [x], [y] of the section, and answers what Flutter was told. */
    function tap(x: number, y: number = 5, target: Element = doc.querySelector('p')!): unknown[] {
        channel.sendMock.mockClear();
        target.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
        return channel.sendMock.mock.calls
            .map(([route, dto]) => [route, ...(dto === undefined ? [] : [readWireOf(dto)])]);
    }

    /** Where the one frame drawn last is in the text, as offsets; null when the last thing done was to clear it. */
    function readFramedOffsets(): number[] | null {
        const set = textMarkService.setLayerRanges as jest.Mock;
        const clear = textMarkService.clearLayer as jest.Mock;
        const lastSet = Math.max(0, ...set.mock.invocationCallOrder);
        if (Math.max(0, ...clear.mock.invocationCallOrder) > lastSet || lastSet === 0) {
            return null;
        }
        const [layer, ranges, style] = set.mock.lastCall as [unknown, TextMarkRangeEntity[], unknown];
        expect([layer, style]).toEqual([TextMarkLayerEnum.PickedHighlight, TextMarkStyleEnum.Outline]);
        expect(ranges).toHaveLength(1);
        expect(ranges[0].sectionIndex).toBe(SECTION_INDEX);
        return [
            ranges[0].resolveStartInDocument(doc).startOffset,
            ranges[0].resolveEndInDocument(doc).startOffset,
        ];
    }

    it('not editing, a tap on a highlight is not told of: it is the lookup\'s', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));

        expect(tap(25)).toEqual([]);
        expect(lookup.setEnabled).not.toHaveBeenCalled();
    });

    it('editing, a tap on a highlight names it, and one beside it says it hit none', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('setHighlightEditing', true);

        expect(tap(20)).toEqual([['onHighlightTapped', { id: 'a' }]]);
        expect(tap(49)).toEqual([['onHighlightTapped', { id: 'a' }]]);
        expect(tap(19)).toEqual([['onTappedOutsideHighlights']]);
        expect(tap(50)).toEqual([['onTappedOutsideHighlights']]);
    });

    it('a tap above or below the highlighted line hits none', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('setHighlightEditing', true);

        expect(tap(25, 0)).toEqual([['onHighlightTapped', { id: 'a' }]]);
        expect(tap(25, 9)).toEqual([['onHighlightTapped', { id: 'a' }]]);
        expect(tap(25, -1)).toEqual([['onTappedOutsideHighlights']]);
        expect(tap(25, 10)).toEqual([['onTappedOutsideHighlights']]);
    });

    it('a highlight over several lines is hit on any of them', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('setHighlightEditing', true);
        view.resolveNavigation.mockImplementation((cfi: string) => ({
            index: SECTION_INDEX,
            anchor: (target: Document) => {
                const range = target.createRange();
                const isStart = cfi.startsWith('2');
                range.setStart(target.querySelector(isStart ? 'p' : 'a')!.firstChild!, isStart ? 2 : 1);
                return range;
            },
        }));

        expect(tap(25, 5)).toEqual([['onHighlightTapped', { id: 'a' }]]);
        expect(tap(5, 15)).toEqual([['onHighlightTapped', { id: 'a' }]]);
        expect(tap(5, 5)).toEqual([['onTappedOutsideHighlights']]);
    });

    it('with two sections on the page, a tap in the second hits the highlight there', () => {
        const other = layOut(SECTION_HTML, {}, FakeLayoutOptions.buildFlowingText()).doc;
        view.renderer.getContents.mockReturnValue([
            new FakeLoadedContent(other, SECTION_INDEX - 1),
            new FakeLoadedContent(doc, SECTION_INDEX),
        ]);
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('setHighlightEditing', true);

        expect(tap(25)).toEqual([['onHighlightTapped', { id: 'a' }]]);
    });

    it.each(['2@a', '5@a'])('a highlight with one end (%s) nowhere in the book is never hit or framed', (lostCfi) => {
        const resolve = view.resolveNavigation.getMockImplementation()!;
        view.resolveNavigation.mockImplementation((cfi: string) => (cfi === lostCfi ? null : resolve(cfi)));
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('setHighlightEditing', true);

        expect(tap(25)).toEqual([['onTappedOutsideHighlights']]);
        channel.receive('pickHighlight', { id: 'a' });
        expect(readFramedOffsets()).toBeNull();
    });

    it('where two highlights overlap, the tap names the one drawn over the other', () => {
        channel.receive('loadHighlights', { highlights: [buildHighlight('under', 0, 6), buildHighlight('over', 4, 9)] });
        channel.receive('setHighlightEditing', true);

        expect(tap(45)).toEqual([['onHighlightTapped', { id: 'over' }]]);
        expect(tap(15)).toEqual([['onHighlightTapped', { id: 'under' }]]);
    });

    it('a highlight at the same place in another section is not the one tapped', () => {
        channel.receive('addHighlight', buildHighlight('elsewhere', 2, 5));
        channel.receive('setHighlightEditing', true);

        expect(tap(25)).toEqual([['onTappedOutsideHighlights']]);
    });

    it('a tap in a document no longer on the page says it hit none', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('setHighlightEditing', true);
        view.renderer.getContents.mockReturnValue([]);

        expect(tap(25)).toEqual([['onTappedOutsideHighlights']]);
    });

    it('a tap on a link or a picture is told of neither way', () => {
        channel.receive('setHighlightEditing', true);

        expect(tap(15, 15, doc.querySelector('a')!)).toEqual([]);
        expect(tap(25, 15, doc.querySelector('img')!)).toEqual([]);
    });

    it('a tap in the page margins says it hit none, only while editing', () => {
        service.attachToView(view as never);
        service.attachToView(view as never);

        view.dispatchEvent(new MouseEvent('click'));
        expect(channel.sendMock).not.toHaveBeenCalled();

        channel.receive('setHighlightEditing', true);
        view.dispatchEvent(new MouseEvent('click'));
        expect(channel.sendMock.mock.calls).toEqual([['onTappedOutsideHighlights']]);
    });

    it('a tap that ends with text selected is told of neither way', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('setHighlightEditing', true);
        // The fake document has no window, so no selection of its own.
        const range = doc.createRange();
        range.selectNodeContents(doc.querySelector('p')!);
        doc.getSelection = () => ({
            isCollapsed: false, rangeCount: 1, getRangeAt: () => range,
        }) as unknown as Selection;

        expect(tap(25)).toEqual([]);
    });

    it('lookup is off while editing, and on again after', () => {
        channel.receive('setHighlightEditing', true);
        channel.receive('setHighlightEditing', false);

        expect(lookup.setEnabled.mock.calls).toEqual([[false], [true]]);
    });

    it('a malformed switch is warned of and changes nothing', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        channel.receive('setHighlightEditing', 'yes');

        expect(warn).toHaveBeenCalledWith('setHighlightEditing: malformed payload');
        expect(lookup.setEnabled).not.toHaveBeenCalled();
    });

    it('the picked highlight is framed, then the next one picked, and none once cleared', () => {
        channel.receive('loadHighlights', { highlights: [buildHighlight('a', 0, 3), buildHighlight('b', 5, 8)] });
        channel.receive('setHighlightEditing', true);

        channel.receive('pickHighlight', { id: 'a' });
        expect(readFramedOffsets()).toEqual([0, 3]);
        channel.receive('pickHighlight', { id: 'b' });
        expect(readFramedOffsets()).toEqual([5, 8]);
        channel.receive('clearPickedHighlight', undefined);
        expect(readFramedOffsets()).toBeNull();
    });

    it('picking the picked highlight again draws nothing again', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('pickHighlight', { id: 'a' });
        channel.receive('pickHighlight', { id: 'a' });

        expect(textMarkService.setLayerRanges).toHaveBeenCalledTimes(1);
        expect(readFramedOffsets()).toEqual([2, 5]);
    });

    it('turning the editing on keeps the frame of a highlight picked before', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('pickHighlight', { id: 'a' });

        channel.receive('setHighlightEditing', true);

        expect(readFramedOffsets()).toEqual([2, 5]);
    });

    it('a change of colour keeps the frame; removing the highlight takes it away', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('setHighlightEditing', true);
        channel.receive('pickHighlight', { id: 'a' });

        channel.receive('updateHighlight', buildHighlight('a', 2, 5, 'blue'));
        expect(readFramedOffsets()).toEqual([2, 5]);
        channel.receive('removeHighlight', { id: 'a' });
        expect(readFramedOffsets()).toBeNull();
    });

    it('changing or removing another highlight leaves the frame', () => {
        channel.receive('loadHighlights', { highlights: [buildHighlight('a', 0, 3), buildHighlight('b', 5, 8)] });
        channel.receive('pickHighlight', { id: 'a' });

        channel.receive('updateHighlight', buildHighlight('b', 5, 8, 'blue'));
        channel.receive('removeHighlight', { id: 'b' });

        expect(readFramedOffsets()).toEqual([0, 3]);
    });

    it('a list loaded without the picked highlight takes the frame away', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('pickHighlight', { id: 'a' });

        channel.receive('loadHighlights', { highlights: [] });

        expect(readFramedOffsets()).toBeNull();
    });

    it('ending the editing takes the frame away', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        channel.receive('setHighlightEditing', true);
        channel.receive('pickHighlight', { id: 'a' });

        channel.receive('setHighlightEditing', false);

        expect(readFramedOffsets()).toBeNull();
    });

    it('a highlight whose place is nowhere in the book gets no frame', () => {
        channel.receive('addHighlight', buildHighlight('a', 2, 5));
        view.resolveNavigation.mockReturnValue(null);
        const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        channel.receive('pickHighlight', { id: 'a' });

        expect(readFramedOffsets()).toBeNull();
        // Reported off the device, without the CFI.
        expect(error).toHaveBeenCalledWith('[Highlight] a CFI could not be resolved');
    });
});
