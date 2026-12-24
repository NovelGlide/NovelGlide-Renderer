import { buildLookupDocumentRepository, pressLookup, releaseLookup } from '../../../../support/LookupTaps';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { LookupHostRepositoryImpl } from '@src/features/lookup/data/repositories/LookupHostRepositoryImpl';
jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { LookupReadingAid } from '../../../../support/LookupReadingAid';
import { LookupEnglishWordFinder } from '@src/features/lookup/domain/services/lookup/LookupEnglishWordFinder';
import { LookupSentenceFinder } from '@src/features/lookup/domain/services/lookup/LookupSentenceFinder';
import { LookupService } from '@src/features/lookup/domain/services/LookupService';
import { FakeLookupReaderRepository } from '../../../../support/FakeLookupReaderRepository';
import { layOut, tearDownLayout, buildTextNode, type FakeSheet, FakeStyle, FakeBox } from '../../../../support/FakeLayout';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { SpyOverlayer } from '../../../../support/SpyOverlayer';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const mockSend = flutterChannelDataSource.sendMock;

/** The reading aid the service asks which character can be looked up; every tap finds the one character under the finger. */
const readingAid = new LookupReadingAid(flutterChannelDataSource);

/** A `LookupService` over [foliateReaderRepository], the fake channel and the reading aid. */
function buildLookupService(foliateReaderRepository: FakeLookupReaderRepository): LookupService {
    return new LookupService(new LookupHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository as never, readingAid.service, buildLookupDocumentRepository(), new LookupEnglishWordFinder(), new LookupSentenceFinder());
}

/**
 * The ways the read-aloud test book hides text: 好一 is
 * transparent, 壞二 a `visibility: hidden` span, 好三 clipped to nothing by
 * CSS `clip`, and `.off` moved out of the layout; the rest are the other
 * ways a page leaves text unpainted. `FakeLayout` answers every style and
 * box from this sheet.
 */
const SHEET: FakeSheet = {
    clear: new FakeStyle({ opacity: '0' }),
    faint: new FakeStyle({ opacity: '0.5' }),
    invisible: new FakeStyle({ visibility: 'hidden' }),
    seen: new FakeStyle({ visibility: 'visible' }),
    clipped: new FakeStyle({ clip: 'rect(0px, 0px, 0px, 0px)', position: 'absolute' }),
    away: new FakeStyle({ offPage: true }),
    squeezed: new FakeStyle({ overflow: 'hidden', box: new FakeBox(1, 1), position: 'absolute' }),
    skippedContent: new FakeStyle({ contentVisibility: 'hidden' }),
};

/** A laid-out section holding [html] after a line of plain text. */
function layOutSection(html: string): Document {
    const { doc } = layOut(`<p>看得到的字。</p>${html}`, SHEET);
    // The frame sits in the top page, which `FakeLayout` does not lay out.
    (doc.defaultView!.frameElement as any).getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 400, 600);
    return doc;
}

function buildFoliateReaderRepository(doc: Document): FakeLookupReaderRepository {
    return new FakeLookupReaderRepository([new FakeLoadedContent(doc, 0, new SpyOverlayer())]);
}

/**
 * A tap that does not move on the text node [data]: `caretRangeFromPoint`
 * puts the caret at its start, then pointerdown and pointerup land on its
 * parent.
 */
function tap(service: LookupService, doc: Document, data: string): void {
    const tapped = buildTextNode(doc, data);
    (doc as any).caretRangeFromPoint = jest.fn((): Range => {
        const range = doc.createRange();
        range.setStart(tapped, 0);
        return range;
    });
    const event = { clientX: 50, clientY: 50, target: tapped.parentElement };
    pressLookup(service, event);
    releaseLookup(service, doc, event);
}

async function settle(): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

describe('LookupService — only text the reader can see is looked up', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        readingAid.findLoneCharacter();
    });

    afterEach(tearDownLayout);

    it.each([
        ['opacity: 0 on its parent (好一)', '<p class="clear">甲</p>'],
        ['opacity: 0 on an ancestor', '<div class="clear"><p><span>甲</span></p></div>'],
        ['a visibility: hidden span in a line that shows (壞二)', '<p>看得到<span class="invisible">甲</span></p>'],
        ['visibility: hidden through an ancestor', '<div class="invisible"><p>甲</p></div>'],
        ['an element CSS clip cuts to nothing (好三)', '<p class="clipped">甲</p>'],
        ['an element moved out of the layout (.off)', '<p class="away">甲</p>'],
        ['a 1 px box that hides its overflow', '<div class="squeezed"><p>甲</p></div>'],
        ['an ancestor with content-visibility: hidden', '<section class="skippedContent"><p>甲</p></section>'],
        ['an inert ancestor', '<div inert=""><p>甲</p></div>'],
        ['a closed details, past its summary', '<details><summary>乙</summary><p>甲</p></details>'],
    ])('a tap on text under %s is a tap on empty space: nothing is sent',
        async (_label: string, html: string) => {
            const doc = layOutSection(html);
            const service = buildLookupService(buildFoliateReaderRepository(doc));

            tap(service, doc, '甲');
            await settle();

            expect(mockSend).not.toHaveBeenCalled();
        });

    it.each([
        ['plain text', '<p>甲</p>'],
        ['half-transparent text', '<p class="faint">甲</p>'],
        ['visibility: visible under a visibility: hidden ancestor', '<div class="invisible"><p class="seen">甲</p></div>'],
        ['the open body of a details', '<details open=""><summary>乙</summary><p>甲</p></details>'],
        ['text before a visibility: hidden span on its line', '<p>甲<span class="invisible">壞二</span></p>'],
    ])('a tap on %s looks it up', async (_label: string, html: string) => {
        const doc = layOutSection(html);
        const service = buildLookupService(buildFoliateReaderRepository(doc));

        tap(service, doc, '甲');
        await settle();

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: '甲' }));
    });

    it('a tap on hidden text while the popover is open closes it, '
        + 'as a tap on empty space does', async () => {
        const doc = layOutSection('<p>乙</p><p class="clear">甲</p>');
        const service = buildLookupService(buildFoliateReaderRepository(doc));
        tap(service, doc, '乙');
        await settle();
        mockSend.mockClear();

        tap(service, doc, '甲');
        await settle();

        expect(mockSend.mock.calls).toEqual([['onLookupDismissRequested']]);
    });

    it('a caret between elements, as on an image before text, '
        + 'looks nothing up', async () => {
        const doc = layOutSection('<p id="figure"><img alt=""/>甲乙</p>');
        const figure = doc.getElementById('figure')!;
        (doc as any).caretRangeFromPoint = jest.fn((): Range => {
            const range = doc.createRange();
            range.setStart(figure, 0);
            return range;
        });
        const service = buildLookupService(buildFoliateReaderRepository(doc));
        const event = { clientX: 50, clientY: 50, target: figure.firstElementChild };

        pressLookup(service, event);
        releaseLookup(service, doc, event);
        await settle();

        expect(mockSend).not.toHaveBeenCalled();
    });
});
