import { ReadingAidDocumentRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { ReadingAidDrawingRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDrawingRepositoryImpl';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
/**
 * Unit tests for the book script `ReadingAidService` reports to Flutter
 * (`setBookScript`, from `reportBookScript`): the service is the only one that
 * sends it, from what the language resolver found. Every input and expected
 * script here is the one the resolver's own tests pinned before the send moved
 * to the service; the cases of the base Han range
 * U+3400–U+FAFF are pinned below.
 */

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

jest.mock('@foliate/overlayer.js', () => ({
    Overlayer: jest.fn(),
}));

import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLanguageReaderRepository } from '../../../../support/FakeLanguageReaderRepository';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();

/** What the book says its language is (`dc:language`); undefined for a book that names none. */
function makeFoliateReaderRepositoryWithLanguage(language: unknown = undefined): FakeLanguageReaderRepository {
    return new FakeLanguageReaderRepository(language);
}

/** A section document whose body text is [text]. */
function makeSection(text: string): Document {
    const doc = document.implementation.createHTMLDocument('section');
    doc.body.textContent = text;
    return doc;
}

/** The reading aid over a book of [language], and the sections it is told about. */
class ScriptReporter {
    private readonly _service: ReadingAidService;

    constructor(language: unknown = undefined) {
        const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage(language);
        this._service = new ReadingAidService({
            readingAidDocumentRepository: new ReadingAidDocumentRepositoryImpl(), readingAidHostRepository: new ReadingAidHostRepositoryImpl({ flutterChannelDataSource }), readingAidDrawingRepository: new ReadingAidDrawingRepositoryImpl(), bookTextDocumentRepository: new BookTextDocumentRepositoryImpl(), readingAidDictionaryRepository: new ReadingAidDictionaryRepositoryImpl(),
            foliateReaderRepository: foliateReaderRepository as never,
        });
    }

    /** Loads a section of [text]. */
    load(text: string): void {
        this._service.reportBookScript(makeSection(text));
    }
}

/** The scripts sent to Flutter so far, in order. */
function listSentScripts(): string[] {
    return flutterChannelDataSource.sendMock.mock.calls
        .filter(([route]) => route === 'setBookScript')
        .map(([, data]) => data.script);
}

describe('ReadingAidService: the book script sent to Flutter', () => {
    beforeEach(() => {
        flutterChannelDataSource.sendMock.mockClear();
    });

    it.each([
        ['zh-Hant', '故事', 'hant'],
        ['zh-TW', '故事', 'hant'],
        ['zh-Hans', '故事', 'hans'],
        ['zh-CN', '故事', 'hans'],
        ['zh', '这么好', 'hans'],
        ['zh', '故事', 'hant'],
        ['zh', 'Hello World 123', 'unknown'],
    ])('dc:language %s and a section of %s: setBookScript is %s', (language, text, script) => {
        new ScriptReporter(language).load(text);

        expect(listSentScripts()).toEqual([script]);
    });

    it('a page with no body, as a fixed-layout page of one SVG picture, has no text and the book language decides', () => {
        const service = new ReadingAidService({
            readingAidDocumentRepository: new ReadingAidDocumentRepositoryImpl(), readingAidHostRepository: new ReadingAidHostRepositoryImpl({ flutterChannelDataSource }), readingAidDrawingRepository: new ReadingAidDrawingRepositoryImpl(), bookTextDocumentRepository: new BookTextDocumentRepositoryImpl(), readingAidDictionaryRepository: new ReadingAidDictionaryRepositoryImpl(),
            foliateReaderRepository: makeFoliateReaderRepositoryWithLanguage('zh-TW') as never,
        });
        const picturePage = document.implementation.createDocument('http://www.w3.org/2000/svg', 'svg');

        service.reportBookScript(picturePage);

        expect(listSentScripts()).toEqual(['hant']);
    });

    it('a page with no body in a book that names no language is of an unknown script', () => {
        const service = new ReadingAidService({
            readingAidDocumentRepository: new ReadingAidDocumentRepositoryImpl(), readingAidHostRepository: new ReadingAidHostRepositoryImpl({ flutterChannelDataSource }), readingAidDrawingRepository: new ReadingAidDrawingRepositoryImpl(), bookTextDocumentRepository: new BookTextDocumentRepositoryImpl(), readingAidDictionaryRepository: new ReadingAidDictionaryRepositoryImpl(),
            foliateReaderRepository: makeFoliateReaderRepositoryWithLanguage() as never,
        });
        const picturePage = document.implementation.createDocument('http://www.w3.org/2000/svg', 'svg');

        service.reportBookScript(picturePage);

        expect(listSentScripts()).toEqual(['unknown']);
    });

    it('pins the base Han range U+3400–U+FAFF: no dc:language and a section '
        + 'of only Hangul syllables (한국어) is sent as hant', () => {
        new ScriptReporter().load('한국어');

        expect(listSentScripts()).toEqual(['hant']);
    });

    it('pins the base Han range U+3400–U+FAFF: dc:language ko and a section '
        + 'of only Hangul syllables (한국어) is sent as hant', () => {
        new ScriptReporter('ko').load('한국어');

        expect(listSentScripts()).toEqual(['hant']);
    });

    it('a second section of the same script sends nothing again', () => {
        const reporter = new ScriptReporter('zh-Hant');

        reporter.load('故事');
        reporter.load('其他文本');

        expect(listSentScripts()).toEqual(['hant']);
    });

    it('a conclusive hant is never downgraded by a later section with no Han', () => {
        const reporter = new ScriptReporter('zh');
        reporter.load('故事');

        reporter.load('Chapter Title 123');

        expect(listSentScripts()).toEqual(['hant']);
    });

    it('a conclusive hans is never downgraded by a later section with no Han', () => {
        const reporter = new ScriptReporter('zh-Hans');
        reporter.load('故事');

        reporter.load('No Han here');

        expect(listSentScripts()).toEqual(['hans']);
    });

    it('an unknown script is upgraded: a first section with no Han sends unknown, '
        + 'a later one with Han sends hant', () => {
        const reporter = new ScriptReporter('zh');

        reporter.load('Chapter Title 123');
        reporter.load('故事');

        expect(listSentScripts()).toEqual(['unknown', 'hant']);
    });
});
