/**
 * The room `ReadingAidService` reserves for its readings: the root classes
 * `reader-reading-aid` (pinyin / furigana above) and `reader-reading-aid-zhuyin`
 * (zhuyin on the right), chosen per document from the document's own writing
 * mode and only while the aid is on. Driven through the real bridge route
 * (`setReadingAid`) and the once-per-document load hook (`applySpacingOnLoad`);
 * the reader is a fake that toggles the class like the real one and counts the
 * layout settle timers it is asked to start.
 */

jest.mock('@sglkc/kuromoji', () => ({ builder: jest.fn() }));

jest.mock('@foliate/overlayer.js', () => ({ Overlayer: jest.fn() }));

import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { buildReadingAidService as buildRealReadingAidService } from '../../../../support/ReadingAidParts';

import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeReadingDictionaries } from '../../../../support/FakeReadingDictionaries';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();

const ABOVE = 'reader-reading-aid';
const RIGHT = 'reader-reading-aid-zhuyin';

/** The renderer of a view that shows no book: it lists no content until a test sets some. */
class FakeRenderer {
    readonly getContents = jest.fn().mockReturnValue([]);
}

/** A view that holds no book. */
class FakeView {
    readonly book = null;
    readonly renderer = new FakeRenderer();
}

/** The bridge the aid reads: no book, the view above, and a spy for each call the aid makes of it. */
class FakeReader {
    readonly view = new FakeView();
    readonly getAllLoadedContents = jest.fn(() => loaded);
    readonly applyRootClass = jest.fn((target: Document, name: string, isOn: boolean) => {
        target.documentElement.classList.toggle(name, isOn);
    });
    readonly startLayoutSettleTimer = jest.fn();
    /** A reflowed book: no page is laid out as one. */
    readonly isFixedLayoutDocument = jest.fn().mockReturnValue(false);
}

let frame: HTMLIFrameElement | null = null;
let doc: Document;
let getComputedStyleSpy: jest.Mock;
let loaded: FakeLoadedContent[];
let reader: FakeReader;

/** A document with a real window whose style read is observable. */
function makeDoc(writingMode: string): void {
    frame = document.createElement('iframe');
    document.body.appendChild(frame);
    doc = frame.contentDocument as Document;
    getComputedStyleSpy = jest.fn().mockReturnValue({ writingMode });
    Object.assign(frame.contentWindow!, { getComputedStyle: getComputedStyleSpy });
}

function buildReadingAidService(): ReadingAidService {
    return buildRealReadingAidService(reader as never, flutterChannelDataSource as never);
}

/** Sends the `setReadingAid` bridge message the Flutter side sends. */
function sendReadingAid(data: object): void {
    flutterChannelDataSource.receive('setReadingAid', data);
}

function hasClass(target: Document, name: string): boolean {
    return target.documentElement.classList.contains(name);
}

beforeEach(() => {
    loaded = [];
    reader = new FakeReader();
});

afterEach(() => {
    frame?.remove();
    frame = null;
});

describe('ReadingAidService — reading-aid spacing classes', () => {
    // Aid on: classes follow the doc's own writing mode.
    it.each([
        ['horizontal, pinyin', 'horizontal-tb', 'hanyuPinyin', true, false],
        ['vertical, pinyin', 'vertical-rl', 'hanyuPinyin', true, false],
        ['horizontal, zhuyin', 'horizontal-tb', 'taiwanZhuyin', false, true],
        ['vertical, zhuyin', 'vertical-rl', 'taiwanZhuyin', true, false],
    ])('aid on, %s: root classes follow the doc own writing mode',
        (_name, writingMode, zhReadingMode, above, right) => {
            makeDoc(writingMode);
            buildReadingAidService();
            loaded = [new FakeLoadedContent(doc, 0)];

            sendReadingAid({ enabled: true, zhReadingMode, language: 'chinese' });

            expect(getComputedStyleSpy).toHaveBeenCalledWith(doc.body);
            expect(hasClass(doc, ABOVE)).toBe(above);
            expect(hasClass(doc, RIGHT)).toBe(right);
        }
    );

    // Not when the aid is turned on: the read-aloud mark puts back the `style`
    // attribute it found, which would undo an indent widened after it was drawn.
    it.each([
        ['reflowed', false, true],
        ['fixed-layout', true, false],
    ])('aid off, %s doc loads: its first-line indents are ready to widen: %s → %s',
        (_name, isFixedLayout, isReady) => {
            makeDoc('horizontal-tb');
            doc.body.innerHTML = '<p style="text-indent: 2em">a</p>';
            reader.isFixedLayoutDocument.mockReturnValue(isFixedLayout);
            const service = buildReadingAidService();

            service.applySpacingOnLoad(doc);

            expect(doc.querySelector('p')!.style.getPropertyValue('text-indent').includes('var('))
                .toBe(isReady);
        });

    it('aid on: a doc loading later reads its own style and gets its classes', () => {
        const service = buildReadingAidService();
        sendReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' });
        makeDoc('horizontal-tb');

        service.applySpacingOnLoad(doc);

        expect(getComputedStyleSpy).toHaveBeenCalledWith(doc.body);
        expect(hasClass(doc, RIGHT)).toBe(true);
        expect(hasClass(doc, ABOVE)).toBe(false);
    });

    it('aid switched from on to off: both classes are removed from a loaded doc', () => {
        makeDoc('horizontal-tb');
        const service = buildReadingAidService();
        service.applySpacingOnLoad(doc);
        loaded = [new FakeLoadedContent(doc, 0)];
        sendReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'chinese' });
        expect(hasClass(doc, ABOVE)).toBe(true);

        sendReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin', language: 'chinese' });

        expect(hasClass(doc, ABOVE)).toBe(false);
        expect(hasClass(doc, RIGHT)).toBe(false);
    });

    it('aid off: the next spacing pass clears the classes a doc was given '
        + 'while the aid was on', () => {
        makeDoc('horizontal-tb');
        const service = buildReadingAidService();
        service.applySpacingOnLoad(doc);
        loaded = [new FakeLoadedContent(doc, 0)];
        sendReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' });
        expect(hasClass(doc, RIGHT)).toBe(true);
        // The aid goes off while the doc is not among the loaded ones, so the
        // doc keeps its reserve until the next spacing pass.
        loaded = [];
        sendReadingAid({ enabled: false, zhReadingMode: 'taiwanZhuyin', language: 'chinese' });
        expect(hasClass(doc, RIGHT)).toBe(true);
        loaded = [new FakeLoadedContent(doc, 0)];

        sendReadingAid({ enabled: false, zhReadingMode: 'taiwanZhuyin', language: 'japanese' });

        expect(hasClass(doc, ABOVE)).toBe(false);
        expect(hasClass(doc, RIGHT)).toBe(false);
    });

    it('a doc without a body is left alone', () => {
        makeDoc('horizontal-tb');
        const service = buildReadingAidService();
        service.applySpacingOnLoad(doc);
        loaded = [new FakeLoadedContent(doc, 0)];
        sendReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'chinese' });
        expect(hasClass(doc, ABOVE)).toBe(true);
        // Aid off, so a pass that reached this doc would clear ABOVE.
        loaded = [];
        sendReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin', language: 'chinese' });
        loaded = [new FakeLoadedContent(doc, 0)];
        doc.body.remove();
        getComputedStyleSpy.mockClear();

        expect(() => service.applySpacingOnLoad(doc)).not.toThrow();
        sendReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin', language: 'japanese' });

        expect(getComputedStyleSpy).not.toHaveBeenCalled();
        expect(hasClass(doc, ABOVE)).toBe(true);
    });

    it('aid on, doc without a window: no throw, treated as horizontal', () => {
        const detached = document.implementation.createHTMLDocument();
        buildReadingAidService();
        loaded = [{ doc: detached, index: 0 }];

        expect(() => sendReadingAid({
            enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese',
        })).not.toThrow();

        expect(detached.defaultView).toBeNull();
        expect(hasClass(detached, RIGHT)).toBe(true);
        expect(hasClass(detached, ABOVE)).toBe(false);
    });

    it('aid off, loading a doc does not read its style; both classes off', () => {
        makeDoc('horizontal-tb');
        const service = buildReadingAidService();

        service.applySpacingOnLoad(doc);

        expect(getComputedStyleSpy).not.toHaveBeenCalled();
        expect(hasClass(doc, ABOVE)).toBe(false);
        expect(hasClass(doc, RIGHT)).toBe(false);
    });

    it('aid off, a spacing pass does not read the doc style', () => {
        makeDoc('vertical-rl');
        const service = buildReadingAidService();
        service.applySpacingOnLoad(doc);
        loaded = [new FakeLoadedContent(doc, 0)];

        sendReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin', language: 'japanese' });

        expect(getComputedStyleSpy).not.toHaveBeenCalled();
        expect(hasClass(doc, ABOVE)).toBe(false);
        expect(hasClass(doc, RIGHT)).toBe(false);
    });

    it('a doc loading with a reserve starts no layout settle', () => {
        const service = buildReadingAidService();
        sendReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'chinese' });
        makeDoc('horizontal-tb');

        service.applySpacingOnLoad(doc);

        expect(hasClass(doc, ABOVE)).toBe(true);
        expect(reader.startLayoutSettleTimer).not.toHaveBeenCalled();
    });
});

describe('ReadingAidService — a changed reserve lays the page out again', () => {
    /** Aid on for a loaded doc of the given writing mode, settle count reset. */
    function startAid(writingMode: string, zhReadingMode: string): void {
        makeDoc(writingMode);
        const service = buildReadingAidService();
        service.applySpacingOnLoad(doc);
        loaded = [new FakeLoadedContent(doc, 0)];
        sendReadingAid({ enabled: true, zhReadingMode, language: 'chinese' });
        reader.startLayoutSettleTimer.mockClear();
    }

    it('the spacing mode changing (above to right) starts one layout settle', () => {
        startAid('horizontal-tb', 'hanyuPinyin');

        sendReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' });

        expect(reader.startLayoutSettleTimer).toHaveBeenCalledTimes(1);
    });

    it('switching the aid on (off to above) starts one layout settle', () => {
        makeDoc('horizontal-tb');
        buildReadingAidService();
        loaded = [new FakeLoadedContent(doc, 0)];

        sendReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'chinese' });

        expect(reader.startLayoutSettleTimer).toHaveBeenCalledTimes(1);
    });

    it('switching the aid off (above to off) starts one layout settle', () => {
        startAid('horizontal-tb', 'hanyuPinyin');

        sendReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin', language: 'chinese' });

        expect(reader.startLayoutSettleTimer).toHaveBeenCalledTimes(1);
    });

    it('a doc without a body is not laid out again, so no settle starts', () => {
        startAid('horizontal-tb', 'hanyuPinyin');
        doc.body.remove();

        sendReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin', language: 'chinese' });

        expect(reader.startLayoutSettleTimer).not.toHaveBeenCalled();
    });

    it('pinyin to zhuyin in vertical text (same spacing mode) starts none', () => {
        startAid('vertical-rl', 'hanyuPinyin');

        sendReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' });

        expect(reader.startLayoutSettleTimer).not.toHaveBeenCalled();
    });

    it('a language change with the same spacing mode starts none', () => {
        startAid('horizontal-tb', 'hanyuPinyin');

        sendReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'japanese' });

        expect(reader.startLayoutSettleTimer).not.toHaveBeenCalled();
    });

    it('a tone-sandhi change with the same spacing mode starts none', () => {
        startAid('horizontal-tb', 'taiwanZhuyin');

        sendReadingAid({
            enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese', toneSandhi: false,
        });

        expect(reader.startLayoutSettleTimer).not.toHaveBeenCalled();
    });

    it('the aid staying off on a doc that never had a reserve starts none', () => {
        makeDoc('horizontal-tb');
        const service = buildReadingAidService();
        service.applySpacingOnLoad(doc);
        loaded = [new FakeLoadedContent(doc, 0)];

        sendReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin', language: 'japanese' });

        expect(reader.startLayoutSettleTimer).not.toHaveBeenCalled();
    });

    it('a doc the spacing never reached before, given no reserve, starts none', () => {
        // No load for this doc, so the service has no record of it.
        makeDoc('horizontal-tb');
        buildReadingAidService();
        loaded = [new FakeLoadedContent(doc, 0)];

        sendReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin', language: 'japanese' });

        expect(reader.startLayoutSettleTimer).not.toHaveBeenCalled();
    });

    it('a doc the spacing never reached before, given a reserve, starts one '
        + 'layout settle', () => {
        makeDoc('horizontal-tb');
        buildReadingAidService();
        sendReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'chinese' });
        reader.startLayoutSettleTimer.mockClear();
        loaded = [new FakeLoadedContent(doc, 0)];

        sendReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'japanese' });

        expect(reader.startLayoutSettleTimer).toHaveBeenCalledTimes(1);
        expect(hasClass(doc, ABOVE)).toBe(true);
    });

    it('a spacing pass with the mode every doc already has starts none', () => {
        startAid('horizontal-tb', 'hanyuPinyin');

        sendReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'japanese' });

        expect(reader.startLayoutSettleTimer).not.toHaveBeenCalled();
    });
});

describe('ReadingAidService — the room while the host downloads the reading file', () => {
    /** The aid over a host that has no reading file yet. */
    function buildReadingAidServiceWithoutFiles(): ReadingAidService {
        return buildRealReadingAidService(
            reader as never,
            flutterChannelDataSource as never,
            undefined,
            new ReadingAidHostRepositoryImpl(flutterChannelDataSource as never),
        );
    }

    it.each([
        ['chinese', 'taiwanZhuyin', 'taiwanZhuyin', RIGHT],
        ['chinese', 'hanyuPinyin', 'hanyuPinyin', ABOVE],
        ['japanese', 'taiwanZhuyin', 'furigana', ABOVE],
    ])('a %s book, %s: no room until the %s file is there, then the room and one layout settle',
        (language, zhReadingMode, notation, className) => {
            makeDoc('horizontal-tb');
            buildReadingAidServiceWithoutFiles();
            loaded = [new FakeLoadedContent(doc, 0)];

            sendReadingAid({ enabled: true, zhReadingMode, language });
            expect(hasClass(doc, ABOVE)).toBe(false);
            expect(hasClass(doc, RIGHT)).toBe(false);
            expect(reader.startLayoutSettleTimer).not.toHaveBeenCalled();

            flutterChannelDataSource.receive('setReadingData', { notation });
            expect(hasClass(doc, className)).toBe(true);
            expect(reader.startLayoutSettleTimer).toHaveBeenCalledTimes(1);
        });

    it('a Chinese book gets no room from the kana file alone', () => {
        makeDoc('horizontal-tb');
        buildReadingAidServiceWithoutFiles();
        loaded = [new FakeLoadedContent(doc, 0)];
        sendReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' });

        flutterChannelDataSource.receive('setReadingData', { notation: 'furigana' });

        expect(hasClass(doc, ABOVE)).toBe(false);
        expect(hasClass(doc, RIGHT)).toBe(false);
    });

    it('a doc that loads before the file is there gets no room, and gets it with the file', () => {
        makeDoc('horizontal-tb');
        const service = buildReadingAidServiceWithoutFiles();
        sendReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' });

        service.applySpacingOnLoad(doc);
        expect(hasClass(doc, RIGHT)).toBe(false);

        loaded = [new FakeLoadedContent(doc, 0)];
        flutterChannelDataSource.receive('setReadingData', { notation: 'taiwanZhuyin' });
        expect(hasClass(doc, RIGHT)).toBe(true);
    });

    it('a file that fails to load gives the room back', async () => {
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const dictionaries = new FakeReadingDictionaries();
        dictionaries.install();
        makeDoc('horizontal-tb');
        const service = buildReadingAidServiceWithoutFiles();
        loaded = [new FakeLoadedContent(doc, 0)];
        flutterChannelDataSource.receive('setReadingData', { notation: 'taiwanZhuyin' });
        sendReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' });
        expect(hasClass(doc, RIGHT)).toBe(true);

        await service.findWordAtAsync('漢字', 0);

        expect(hasClass(doc, RIGHT)).toBe(false);
        dictionaries.restore();
        jest.restoreAllMocks();
    });
});
