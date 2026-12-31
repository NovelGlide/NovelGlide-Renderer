import { buildLookupDocumentRepository, pressLookup, releaseLookup } from '../../../../support/LookupTaps';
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
import { layOut, tearDownLayout, buildTextNode } from '../../../../support/FakeLayout';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { SpyOverlayer } from '../../../../support/SpyOverlayer';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const mockSend = flutterChannelDataSource.sendMock;

/** The reading aid the service asks which character can be looked up; every tap finds the one character under the finger. */
const readingAid = new LookupReadingAid(flutterChannelDataSource);

/** A `LookupService` over the one section [doc], the fake channel and the reading aid. */
function buildServiceOver(doc: Document): LookupService {
    const foliateReaderRepository = new FakeLookupReaderRepository([new FakeLoadedContent(doc, 0, new SpyOverlayer())]);
    return new LookupService(new LookupHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository as never, readingAid.service, buildLookupDocumentRepository(), new LookupEnglishWordFinder(), new LookupSentenceFinder(), buildTextMarkColorRepository());
}

/** A laid-out section holding [html] after a line of plain text. */
function layOutSection(html: string): Document {
    const { doc } = layOut(`<p>看得到的字。</p>${html}`);
    // The frame sits in the top page, which `FakeLayout` does not lay out.
    (doc.defaultView!.frameElement as any).getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 400, 600);
    return doc;
}

async function settle(): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

describe('LookupService — a tap on a reading looks nothing up, whoever drew it', () => {
    const RUBY = '<p id="line"><ruby><span>甲</span><rp>（</rp><rt>か<span>ぶ</span></rt><rp>）</rp></ruby></p>'
        + '<p><ruby>乙<rtc>きのと</rtc></ruby></p>';

    let hasReadingAt: jest.SpyInstance;

    beforeEach(() => {
        jest.clearAllMocks();
        readingAid.findLoneCharacter();
        hasReadingAt = jest.spyOn(readingAid.service, 'hasReadingAt');
    });

    afterEach(() => {
        // The spy on `hasReadingAt`, on the reading aid every test shares.
        hasReadingAt.mockRestore();
        tearDownLayout();
    });

    /** Taps [target] in [doc], with the caret at the start of the text node [data]. */
    async function tapAsync(
        doc: Document,
        target: Element,
        data: string,
        service: LookupService = buildServiceOver(doc),
    ): Promise<void> {
        const caretNode = buildTextNode(doc, data);
        (doc as any).caretRangeFromPoint = jest.fn((): Range => {
            const range = doc.createRange();
            range.setStart(caretNode, 0);
            return range;
        });
        const event = { clientX: 50, clientY: 50, target };
        pressLookup(service, event);
        releaseLookup(service, doc, event);
        await settle();
    }

    it.each([
        ['its text', 'rt', 'か'],
        ['text inside an element of it', 'rt span', 'ぶ'],
        ['the bracket around it', 'rp', '（'],
        ['a container of readings', 'rtc', 'きのと'],
        ['it, with the caret in the characters beside it', 'rt', '甲'],
        ['the line, with the caret in the reading', '#line', 'か'],
    ])('a tap on %s looks nothing up', async (_label: string, selector: string, data: string) => {
        const doc = layOutSection(RUBY);

        await tapAsync(doc, doc.querySelector(selector)!, data);

        expect(mockSend).not.toHaveBeenCalled();
    });

    it('a tap on a reading the aid drew looks nothing up, though the caret is in the text beside it', async () => {
        const doc = layOutSection('<p>甲</p>');
        hasReadingAt.mockReturnValue(true);

        await tapAsync(doc, doc.querySelector('p')!, '看得到的字。');

        expect(hasReadingAt).toHaveBeenCalledWith(doc, 50, 50);
        expect(mockSend).not.toHaveBeenCalled();
    });

    it('a tap on the characters it stands beside looks them up', async () => {
        const doc = layOutSection(RUBY);

        await tapAsync(doc, doc.querySelector('ruby span')!, '甲');

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: '甲' }));
    });

    it.each([
        ['the book\'s', 'rt', false],
        ['one the aid drew', 'p', true],
    ])('while the popover is open, a tap on a reading, %s, closes it', async (_label, selector, isDrawn) => {
        const doc = layOutSection(RUBY);
        const service = buildServiceOver(doc);
        await tapAsync(doc, doc.querySelector('ruby span')!, '甲', service);
        mockSend.mockClear();
        hasReadingAt.mockReturnValue(isDrawn);

        await tapAsync(doc, doc.querySelector(selector)!, 'か', service);

        expect(mockSend.mock.calls).toEqual([['onLookupDismissRequested']]);
    });
});
