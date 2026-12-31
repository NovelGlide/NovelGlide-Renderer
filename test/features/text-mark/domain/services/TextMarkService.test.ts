import { TextMarkHostRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkHostRepositoryImpl';
import { Overlayer } from '@foliate/overlayer.js';

import { SHARED_SVG_NAMESPACE } from '@src/core/shared/domain/entities/SharedSvgNamespace';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';
import { TextMarkLayerEnum } from '@src/features/text-mark/domain/entities/TextMarkLayerEnum';
import { TextMarkRangeEntity, type TextMarkPositionResolver } from '@src/features/text-mark/domain/entities/TextMarkRangeEntity';
import { TextMarkStyleEnum } from '@src/features/text-mark/domain/entities/TextMarkStyleEnum';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { buildTextMarkDrawingRepository, buildTextMarkColorRepository } from '../../../../support/TextMarkParts';
import { buildReadingAidService } from '../../../../support/ReadingAidParts';
import { installHighlightApi } from '../../../../support/FakeHighlightApi';
import { layOut, tearDownLayout, FakeLayoutOptions } from '../../../../support/FakeLayout';
import { FakeOverlayer } from '../../../../support/FakeOverlayer';
import { type FakeOverlayerMark } from '../../../../support/FakeOverlayerMark';
import {
    isFilledWhite,
    NEGATIVE_MARK_OUTSET_PX as OUTSET,
    readNegativeShapes,
    readTextsUnderDrawing,
} from '../../../../support/NegativeDrawing';

/**
 * `TextMarkService` (`src/features/text-mark/domain/services/TextMarkService.ts`) keeping each
 * layer of marks over the book's text, and showing it in every loaded section
 * document of the section its ranges are in: the documents in view, preloaded
 * and kept for the voice, each with its own copy of the section's text.
 *
 * The service runs over a real `TextMarkDrawingRepositoryImpl`, which draws each range as
 * its negative on the document's overlayer; what a document
 * shows is read from its overlayer, as the characters under each mark's
 * drawing. It also holds the page colour the negative inverts,
 * written on the outer page's root and on the root of each section document,
 * where the colour behind the marked text is chosen from it,
 * and draws a document's layers again once the reading aid has added that
 * document's readings, so the mark sits over them.
 *
 * A tag in a test name names the behaviour it pins:
 * - a layer set shows in every loaded document of its ranges' section,
 *   and another section's documents are left untouched; a layer with ranges
 *   of two sections shows each section's ranges only in that section's
 *   documents.
 * - setting it again leaves only the new ranges shown, wherever the old
 *   ones were.
 * - clearing it leaves nothing of it in any loaded document; clearing
 *   again, or clearing a layer never set, is harmless.
 * - a document loaded after the layer was set shows it from the next
 *   page change on.
 * - a page change neither finds the ranges again nor paints again in a
 *   document the layer is drawn in; new ranges count every document as not
 *   drawn; a document with no overlayer counts as not drawn until it has one.
 * - the reader gets one service, whoever asks for it.
 */

/** The section most tests mark. */
const SECTION_INDEX = 2;

/** Another section of the book. */
const OTHER_SECTION_INDEX = 3;

/** The read-aloud layer's name: the prefix of its overlayer keys. */
const READ_ALOUD_LAYER_NAME = 'ng-read-aloud';

/** Three sentences in one text node. */
const THREE_SENTENCES_HTML = '<p id="a">甲乙丙。丁戊己。庚辛。</p>';

/** The reader around the service: the documents loaded, which a test changes as a page move does. */
class FakeTextMarkReader {
    constructor(readonly loadedContents: Array<FakeLoadedContent<FakeOverlayer> | FakeLoadedContent<Overlayer>>) {}

    getAllLoadedContents(): Array<FakeLoadedContent<FakeOverlayer> | FakeLoadedContent<Overlayer>> {
        return this.loadedContents;
    }
}

const flutterChannelDataSource = new FakeFlutterChannelDataSource();

/** A real reading aid over [reader]. */
function createReadingAidService(reader: FakeTextMarkReader): ReadingAidService {
    return buildReadingAidService(reader as any, flutterChannelDataSource as never);
}

/** The service over [reader], painting through a real painter and a real reading aid. */
function buildTextMarkService(reader: FakeTextMarkReader): TextMarkService {
    const readingAidService = createReadingAidService(reader);
    return new TextMarkService(
        new TextMarkHostRepositoryImpl(flutterChannelDataSource),
        reader as any,
        readingAidService,
        buildTextMarkDrawingRepository(),
        buildTextMarkColorRepository(),
    );
}

/**
 * The place before the character at [offset] of the first text of `#a`,
 * found in whichever document of the section it is asked in, as foliate's
 * CFI anchors are.
 */
function buildPositionResolver(offset: number): TextMarkPositionResolver {
    function resolvePositionInDocument(doc: Document): Range {
        const range = doc.createRange();
        range.setStart(doc.querySelector('#a')!.firstChild!, offset);
        return range;
    }
    return resolvePositionInDocument;
}

/** The text of section [sectionIndex] from [startOffset] to [endOffset] of its first text. */
function createMarkRange(sectionIndex: number, startOffset: number, endOffset: number): TextMarkRangeEntity {
    return new TextMarkRangeEntity(sectionIndex, buildPositionResolver(startOffset), buildPositionResolver(endOffset));
}

/**
 * The text of section [sectionIndex] from [startOffset] to [endOffset] of its
 * first text, adding to [resolvedDocuments] each document its ends are found in.
 */
function createRecordingMarkRange(
    sectionIndex: number,
    startOffset: number,
    endOffset: number,
    resolvedDocuments: Document[],
): TextMarkRangeEntity {
    const markRange = createMarkRange(sectionIndex, startOffset, endOffset);
    function resolveStartInDocument(doc: Document): Range {
        resolvedDocuments.push(doc);
        return markRange.resolveStartInDocument(doc);
    }
    function resolveEndInDocument(doc: Document): Range {
        resolvedDocuments.push(doc);
        return markRange.resolveEndInDocument(doc);
    }
    return new TextMarkRangeEntity(sectionIndex, resolveStartInDocument, resolveEndInDocument);
}

/** How many ends of a recording range were found in [doc], of those [resolvedDocuments] holds. */
function countResolutionsInDocument(resolvedDocuments: readonly Document[], doc: Document): number {
    return resolvedDocuments.filter((resolvedDocument) => resolvedDocument === doc).length;
}

/** 甲乙丙。 of section [sectionIndex]. */
function createFirstSentenceRange(sectionIndex: number): TextMarkRangeEntity {
    return createMarkRange(sectionIndex, 0, 4);
}

/** 丁戊己。 of section [sectionIndex]. */
function createSecondSentenceRange(sectionIndex: number): TextMarkRangeEntity {
    return createMarkRange(sectionIndex, 4, 8);
}

/** A document of section [index] with text flowing, and an overlayer. */
function createOverlayerContent(index: number): FakeLoadedContent<FakeOverlayer> {
    return new FakeLoadedContent(layOut(THREE_SENTENCES_HTML, {}, FakeLayoutOptions.buildFlowingText()).doc, index, new FakeOverlayer());
}

/** A document of section [index] foliate has not given an overlayer yet. */
function createBareContent(index: number): FakeLoadedContent<FakeOverlayer> {
    return new FakeLoadedContent(layOut(THREE_SENTENCES_HTML, {}, FakeLayoutOptions.buildFlowingText()).doc, index);
}

/** Sets the read-aloud layer of [service] to [ranges], in the negative style. */
function markReadAloud(service: TextMarkService, ranges: readonly TextMarkRangeEntity[]): void {
    service.setLayerRanges(TextMarkLayerEnum.ReadAloud, ranges, TextMarkStyleEnum.Negative);
}

/** The read-aloud marks [content]'s overlayer shows. */
function findReadAloudMarks(content: FakeLoadedContent<FakeOverlayer>): FakeOverlayerMark[] {
    return content.overlayer?.marks.filter((mark) => mark.key.startsWith(`${READ_ALOUD_LAYER_NAME}:`)) ?? [];
}

/** The text each read-aloud mark of [content] inverts, read under its drawing as foliate draws it. */
function readMarkedTexts(content: FakeLoadedContent<FakeOverlayer>): string[] {
    return findReadAloudMarks(content).map((mark) => readTextsUnderDrawing(
        content.doc,
        () => mark.draw(mark.range.getClientRects(), mark.options),
    ).join(''));
}

/** How many times anything was added to or removed from [content]'s overlayer since its calls were cleared. */
function countOverlayerChanges(content: FakeLoadedContent<FakeOverlayer>): number {
    return content.overlayer!.add.mock.calls.length + content.overlayer!.remove.mock.calls.length;
}

/** Clears the record of what reached [contents]' overlayers. */
function clearOverlayerCalls(contents: readonly FakeLoadedContent<FakeOverlayer>[]): void {
    contents.forEach((content) => {
        content.overlayer?.add.mockClear();
        content.overlayer?.remove.mockClear();
    });
}

afterEach(() => {
    tearDownLayout();
});

describe('TextMarkService', () => {
    describe('setLayerRanges', () => {
        it('shows the layer in every loaded document of the ranges\' section, and in no other', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const preloaded = createOverlayerContent(SECTION_INDEX);
            const other = createOverlayerContent(OTHER_SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([active, preloaded, other]));

            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            expect([active, preloaded, other].map(readMarkedTexts)).toEqual([['丁戊己。'], ['丁戊己。'], []]);
        });

        it('asks the drawing to paint only the documents of the ranges\' section', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const other = createOverlayerContent(OTHER_SECTION_INDEX);
            const reader = new FakeTextMarkReader([active, other]);
            const drawing = buildTextMarkDrawingRepository();
            const paint = jest.spyOn(drawing, 'paintLayerInDocument');
            const service = new TextMarkService(
                new TextMarkHostRepositoryImpl(flutterChannelDataSource),
                reader as any,
                createReadingAidService(reader),
                drawing,
                buildTextMarkColorRepository(),
            );

            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            expect(paint.mock.calls.map((call) => call[3])).toEqual([active.doc]);
        });

        it('shows in each document a mark at that document\'s own text', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const preloaded = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([active, preloaded]));

            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            [active, preloaded].forEach((content) => {
                const [mark] = findReadAloudMarks(content);
                expect(mark.range.startContainer.ownerDocument).toBe(content.doc);
            });
        });

        it('with ranges of two sections, shows each section\'s range only in that section\'s documents, '
            + 'found only in them', () => {
            const sectionContent = createOverlayerContent(SECTION_INDEX);
            const otherContent = createOverlayerContent(OTHER_SECTION_INDEX);
            const loadedContents = [sectionContent, otherContent];
            const documentSectionIndexMap = new Map(loadedContents.map((content) => [content.doc, content.index]));
            const sectionResolvedDocuments: Document[] = [];
            const otherResolvedDocuments: Document[] = [];
            const service = buildTextMarkService(new FakeTextMarkReader(loadedContents));

            markReadAloud(service, [
                createRecordingMarkRange(SECTION_INDEX, 4, 8, sectionResolvedDocuments),
                createRecordingMarkRange(OTHER_SECTION_INDEX, 0, 4, otherResolvedDocuments),
            ]);

            expect(loadedContents.map(readMarkedTexts)).toEqual([['丁戊己。'], ['甲乙丙。']]);
            expect(new Set(sectionResolvedDocuments.map((doc) => documentSectionIndexMap.get(doc))))
                .toEqual(new Set([SECTION_INDEX]));
            expect(new Set(otherResolvedDocuments.map((doc) => documentSectionIndexMap.get(doc))))
                .toEqual(new Set([OTHER_SECTION_INDEX]));
        });

        it('set again in the same section, shows only the new ranges', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const preloaded = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([active, preloaded]));

            markReadAloud(service, [createFirstSentenceRange(SECTION_INDEX)]);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            expect([active, preloaded].map(readMarkedTexts)).toEqual([['丁戊己。'], ['丁戊己。']]);
        });

        it('set again in another section, erases the old section\'s documents and shows in the new one\'s', () => {
            const oldContent = createOverlayerContent(SECTION_INDEX);
            const newContent = createOverlayerContent(OTHER_SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([oldContent, newContent]));

            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            markReadAloud(service, [createFirstSentenceRange(OTHER_SECTION_INDEX)]);

            expect([oldContent, newContent].map(readMarkedTexts)).toEqual([[], ['甲乙丙。']]);
        });

        it('set again with fewer ranges, shows none of the old ones', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));

            markReadAloud(service, [createFirstSentenceRange(SECTION_INDEX), createMarkRange(SECTION_INDEX, 8, 11)]);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

        it('leaves a document with no overlayer yet unmarked, without an error, and marks the rest', () => {
            const bareContent = createBareContent(SECTION_INDEX);
            const overlayerContent = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([bareContent, overlayerContent]));

            expect(() => markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)])).not.toThrow();

            expect([bareContent, overlayerContent].map(readMarkedTexts)).toEqual([[], ['丁戊己。']]);
        });

        it('a sentence in the preloaded next chapter, or in a voice\'s document: drawn there first, '
            + 'and there unchanged when that document comes into view', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const nextChapter = createOverlayerContent(OTHER_SECTION_INDEX);
            const voiceDocument = createOverlayerContent(OTHER_SECTION_INDEX);
            const reader = new FakeTextMarkReader([active, nextChapter, voiceDocument]);
            const service = buildTextMarkService(reader);
            markReadAloud(service, [createSecondSentenceRange(OTHER_SECTION_INDEX)]);
            const markedBeforeTurn = [active, nextChapter, voiceDocument].map(readMarkedTexts);
            clearOverlayerCalls([active, nextChapter, voiceDocument]);

            // The next chapter swaps into view; the old active document goes.
            reader.loadedContents.splice(0, 1);
            service.drawInNewlyLoadedDocuments();

            expect(markedBeforeTurn).toEqual([[], ['丁戊己。'], ['丁戊己。']]);
            expect([nextChapter, voiceDocument].map(countOverlayerChanges)).toEqual([0, 0]);
            expect([nextChapter, voiceDocument].map(readMarkedTexts)).toEqual([['丁戊己。'], ['丁戊己。']]);
        });
    });

    describe('clearLayer', () => {
        it('erases the layer from every loaded document', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const preloaded = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([active, preloaded]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            service.clearLayer(TextMarkLayerEnum.ReadAloud);

            expect([active, preloaded].map((content) => content.overlayer!.marks)).toEqual([[], []]);
        });

        it('erases it too from a document of the section loaded since it was set', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([content]);
            const service = buildTextMarkService(reader);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            const reloaded = createOverlayerContent(SECTION_INDEX);
            reader.loadedContents.push(reloaded);
            service.drawInNewlyLoadedDocuments();

            service.clearLayer(TextMarkLayerEnum.ReadAloud);

            expect([content, reloaded].map((loaded) => loaded.overlayer!.marks)).toEqual([[], []]);
        });

        it('cleared twice, changes nothing more and throws nothing', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            service.clearLayer(TextMarkLayerEnum.ReadAloud);

            expect(() => service.clearLayer(TextMarkLayerEnum.ReadAloud)).not.toThrow();

            expect(content.overlayer!.marks).toEqual([]);
        });

        it('cleared when never set, leaves every document as it was, other marks included', () => {
            const overlayerContent = createOverlayerContent(SECTION_INDEX);
            const bareContent = createBareContent(SECTION_INDEX);
            const othersRange = overlayerContent.doc.createRange();
            overlayerContent.overlayer!.add('annotation', othersRange, jest.fn(), { color: 'yellow' });
            const service = buildTextMarkService(new FakeTextMarkReader([overlayerContent, bareContent]));

            expect(() => service.clearLayer(TextMarkLayerEnum.ReadAloud)).not.toThrow();

            expect(overlayerContent.overlayer!.marks.map((mark) => mark.key)).toEqual(['annotation']);
        });

        it('keeps a reader highlight over the cleared sentence, and every other key', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const annotationRange = content.doc.createRange();
            annotationRange.selectNodeContents(content.doc.querySelector('#a')!.firstChild!);
            content.overlayer!.add('annotation', annotationRange, jest.fn(), { color: 'yellow' });
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            service.clearLayer(TextMarkLayerEnum.ReadAloud);

            expect(content.overlayer!.marks.map((mark) => mark.key)).toEqual(['annotation']);
        });
    });

    describe('drawInNewlyLoadedDocuments', () => {
        it('shows the layer in a document of its section loaded after it was set', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([content]);
            const service = buildTextMarkService(reader);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            const reloaded = createOverlayerContent(SECTION_INDEX);
            reader.loadedContents.push(reloaded);
            service.drawInNewlyLoadedDocuments();

            expect([content, reloaded].map(readMarkedTexts)).toEqual([['丁戊己。'], ['丁戊己。']]);
        });

        it('shows the layer in a document of its section once foliate gave it an overlayer', () => {
            const content = createBareContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            content.overlayer = new FakeOverlayer();
            service.drawInNewlyLoadedDocuments();

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

        it('a document with no overlayer yet and the CSS Custom Highlight API: marking it '
            + 'registers nothing in CSS.highlights and throws nothing; once foliate gave it an overlayer, '
            + 'the page change shows the mark', () => {
            const content = createBareContent(SECTION_INDEX);
            const highlightMap = installHighlightApi(content.doc);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));

            expect(() => markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)])).not.toThrow();
            expect(highlightMap.size).toBe(0);

            content.overlayer = new FakeOverlayer();
            service.drawInNewlyLoadedDocuments();

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
            expect(highlightMap.size).toBe(0);
        });

        it('leaves a newly loaded document of another section unmarked', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([content]);
            const service = buildTextMarkService(reader);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            const other = createOverlayerContent(OTHER_SECTION_INDEX);
            reader.loadedContents.push(other);
            service.drawInNewlyLoadedDocuments();

            expect(readMarkedTexts(other)).toEqual([]);
        });

        it('shows nothing in a newly loaded document once the layer was cleared', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([content]);
            const service = buildTextMarkService(reader);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            service.clearLayer(TextMarkLayerEnum.ReadAloud);

            const reloaded = createOverlayerContent(SECTION_INDEX);
            reader.loadedContents.push(reloaded);
            service.drawInNewlyLoadedDocuments();

            expect([content, reloaded].map(readMarkedTexts)).toEqual([[], []]);
        });

        it('shows nothing with no layer ever set', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));

            service.drawInNewlyLoadedDocuments();

            expect(content.overlayer!.marks).toEqual([]);
        });

        it('a page change in the same chapter neither finds the ranges again nor paints again '
            + 'in a document the layer was drawn in when set', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const preloaded = createOverlayerContent(SECTION_INDEX);
            const resolvedDocuments: Document[] = [];
            const service = buildTextMarkService(new FakeTextMarkReader([content, preloaded]));
            markReadAloud(service, [createRecordingMarkRange(SECTION_INDEX, 4, 8, resolvedDocuments)]);
            const resolutionCountAfterSet = resolvedDocuments.length;
            clearOverlayerCalls([content, preloaded]);

            service.drawInNewlyLoadedDocuments();
            service.drawInNewlyLoadedDocuments();

            expect(resolvedDocuments).toHaveLength(resolutionCountAfterSet);
            expect([content, preloaded].map(countOverlayerChanges)).toEqual([0, 0]);
            expect([content, preloaded].map(readMarkedTexts)).toEqual([['丁戊己。'], ['丁戊己。']]);
        });

        it('draws a document of the section loaded since, finding the ranges only in it, '
            + 'and then not again', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([content]);
            const resolvedDocuments: Document[] = [];
            const service = buildTextMarkService(reader);
            markReadAloud(service, [createRecordingMarkRange(SECTION_INDEX, 4, 8, resolvedDocuments)]);
            const contentResolutionCount = countResolutionsInDocument(resolvedDocuments, content.doc);
            const reloaded = createOverlayerContent(SECTION_INDEX);
            reader.loadedContents.push(reloaded);

            service.drawInNewlyLoadedDocuments();
            const reloadedResolutionCount = countResolutionsInDocument(resolvedDocuments, reloaded.doc);
            service.drawInNewlyLoadedDocuments();

            expect([content, reloaded].map(readMarkedTexts)).toEqual([['丁戊己。'], ['丁戊己。']]);
            expect(countResolutionsInDocument(resolvedDocuments, content.doc)).toBe(contentResolutionCount);
            expect(reloadedResolutionCount).toBeGreaterThan(0);
            expect(countResolutionsInDocument(resolvedDocuments, reloaded.doc)).toBe(reloadedResolutionCount);
        });

        it('after the layer is set to new ranges, draws them in a document drawn with the old ones '
            + 'that was not loaded when they were set', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([content]);
            const service = buildTextMarkService(reader);
            markReadAloud(service, [createFirstSentenceRange(SECTION_INDEX)]);

            // The document drops out of the loaded ones while the ranges
            // change, so setting the new ranges cannot reach it, and comes
            // back as it was.
            reader.loadedContents.splice(0);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            reader.loadedContents.push(content);
            service.drawInNewlyLoadedDocuments();

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

        it('does not count a document with no overlayer as drawn, and draws it once it has one', () => {
            const content = createBareContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            service.drawInNewlyLoadedDocuments();
            service.drawInNewlyLoadedDocuments();

            content.overlayer = new FakeOverlayer();
            service.drawInNewlyLoadedDocuments();

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

        it('after the layer was cleared, draws nothing and finds no range in any document', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([content]);
            const resolvedDocuments: Document[] = [];
            const service = buildTextMarkService(reader);
            markReadAloud(service, [createRecordingMarkRange(SECTION_INDEX, 4, 8, resolvedDocuments)]);
            service.clearLayer(TextMarkLayerEnum.ReadAloud);
            const resolutionCountAfterClear = resolvedDocuments.length;

            const reloaded = createOverlayerContent(SECTION_INDEX);
            reader.loadedContents.push(reloaded);
            service.drawInNewlyLoadedDocuments();

            expect([content, reloaded].map((loaded) => loaded.overlayer!.marks)).toEqual([[], []]);
            expect(resolvedDocuments).toHaveLength(resolutionCountAfterClear);
        });

        it('the view replaced: the document loaded in its place is drawn once, from the start', () => {
            const replaced = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([replaced]);
            const service = buildTextMarkService(reader);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            // foliate drops the old view, its svg and the marks on it with it,
            // and loads the section again in a new one.
            reader.loadedContents.splice(0);
            const loadedAgain = createOverlayerContent(SECTION_INDEX);
            reader.loadedContents.push(loadedAgain);
            service.drawInNewlyLoadedDocuments();
            service.drawInNewlyLoadedDocuments();

            expect(loadedAgain.overlayer!.add).toHaveBeenCalledTimes(1);
            expect(readMarkedTexts(loadedAgain)).toEqual(['丁戊己。']);
        });
    });

    // the zhuyin the reading aid draws is inverted
    // with the sentence, so the mark sits over the readings. foliate stacks
    // its drawings in the order added, and the aid adds a page's readings
    // after the mark (a page turn, a relayout); once it has, the service adds
    // that document's layers again, last.
    describe('the reading aid\'s readings under the mark', () => {
        /** A document of section [index] with text flowing, on foliate's own overlayer. */
        function createFakeLoadedContent<Overlayer>(index: number): FakeLoadedContent<Overlayer> {
            return new FakeLoadedContent(layOut(THREE_SENTENCES_HTML, {}, FakeLayoutOptions.buildFlowingText()).doc, index, new Overlayer());
        }

        /** Adds a reading over the whole text of [content] under [key], drawn as the reading aid draws one. */
        function addReading(content: FakeLoadedContent<Overlayer>, key: string): void {
            const range = content.doc.createRange();
            range.selectNodeContents(content.doc.querySelector('#a')!.firstChild!);
            function drawReading(): SVGGElement {
                const group = document.createElementNS(SHARED_SVG_NAMESPACE, 'g');
                group.append(document.createElementNS(SHARED_SVG_NAMESPACE, 'text'));
                return group;
            }
            content.overlayer.add(key, range, drawReading);
        }

        /** What [content]'s svg stacks, bottom first: `mark` for the read-aloud mark's group, `reading` for the rest. */
        function readStack(content: FakeLoadedContent<Overlayer>): string[] {
            return Array.from(content.overlayer.element.children, (group) => (isFilledWhite(group) ? 'mark' : 'reading'));
        }

        /** The text the mark on top of [content]'s svg inverts. */
        function readTopMarkText(content: FakeLoadedContent<Overlayer>): string[] {
            return readTextsUnderDrawing(content.doc, () => content.overlayer.element.lastElementChild!);
        }

        /**
         * Takes over the reading aid's `addReadingsAddedListener`, so a test sends the
         * notice the aid sends once it has added a page's readings; returns
         * the listeners registered with it.
         */
        function captureReadingsAddedListeners(): Array<(doc: Document) => void> {
            const listeners: Array<(doc: Document) => void> = [];
            jest.spyOn(ReadingAidService.prototype, 'addReadingsAddedListener')
                .mockImplementation((listener: (doc: Document) => void) => {
                    listeners.push(listener);
                });
            return listeners;
        }

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('readings added after the mark: drawing the document\'s layers again puts the mark '
            + 'over them, inverting the same sentence', () => {
            const content = createFakeLoadedContent<Overlayer>(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            addReading(content, 'reading:0');
            addReading(content, 'reading:1');
            const stackBefore = readStack(content);

            service.redrawLayersInDocument(content.doc);

            expect(stackBefore).toEqual(['mark', 'reading', 'reading']);
            expect(readStack(content)).toEqual(['reading', 'reading', 'mark']);
            expect(readTopMarkText(content)).toEqual(['丁戊己。']);
        });

        it('the service listens to the reading aid from the start: its notice that a page\'s '
            + 'readings were added puts the mark back on top of that document', () => {
            const listeners = captureReadingsAddedListeners();
            const content = createFakeLoadedContent<Overlayer>(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            const listenerCountAtStart = listeners.length;
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            addReading(content, 'reading:0');

            listeners.forEach((listener) => listener(content.doc));

            expect(listenerCountAtStart).toBe(1);
            expect(readStack(content)).toEqual(['reading', 'mark']);
            expect(readTopMarkText(content)).toEqual(['丁戊己。']);
        });

        it('the notice for one document draws only that document\'s layers again', () => {
            const listeners = captureReadingsAddedListeners();
            const active = createOverlayerContent(SECTION_INDEX);
            const preloaded = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([active, preloaded]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            clearOverlayerCalls([active, preloaded]);

            listeners.forEach((listener) => listener(active.doc));

            expect(active.overlayer!.add).toHaveBeenCalledTimes(1);
            expect(countOverlayerChanges(preloaded)).toBe(0);
            expect([active, preloaded].map(readMarkedTexts)).toEqual([['丁戊己。'], ['丁戊己。']]);
        });

        it('a document unloaded while the readings were awaited: nothing is drawn and nothing thrown',
            () => {
                const listeners = captureReadingsAddedListeners();
                const kept = createOverlayerContent(SECTION_INDEX);
                const unloaded = createOverlayerContent(SECTION_INDEX);
                const reader = new FakeTextMarkReader([kept, unloaded]);
                const service = buildTextMarkService(reader);
                markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
                clearOverlayerCalls([kept, unloaded]);
                reader.loadedContents.splice(1, 1);

                expect(() => listeners.forEach((listener) => listener(unloaded.doc))).not.toThrow();
                expect(() => service.redrawLayersInDocument(unloaded.doc)).not.toThrow();

                expect(listeners).toHaveLength(1);
                expect([kept, unloaded].map(countOverlayerChanges)).toEqual([0, 0]);
            });

        it('readings added in a document of another section, or after the layer was cleared: '
            + 'nothing is drawn there', () => {
            const listeners = captureReadingsAddedListeners();
            const marked = createOverlayerContent(SECTION_INDEX);
            const other = createOverlayerContent(OTHER_SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([marked, other]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            clearOverlayerCalls([marked, other]);

            listeners.forEach((listener) => listener(other.doc));
            const otherChanges = countOverlayerChanges(other);
            service.clearLayer(TextMarkLayerEnum.ReadAloud);
            clearOverlayerCalls([marked]);
            listeners.forEach((listener) => listener(marked.doc));

            expect(listeners).toHaveLength(1);
            expect([otherChanges, countOverlayerChanges(marked)]).toEqual([0, 0]);
            expect([marked, other].map(readMarkedTexts)).toEqual([[], []]);
        });

        // the pinyin and kana the aid draws above the text are not
        // inverted. The mark asks the aid for their boxes in the document it
        // draws in, and cuts them out of its own.
        it('the mark drawn in a document cuts out the boxes the reading aid answers for that '
            + 'document\'s readings above the text', () => {
            const content = createFakeLoadedContent<Overlayer>(SECTION_INDEX);
            const reading = new DOMRect(40, 0, 20, 2);
            const askedDocuments: Document[] = [];
            jest.spyOn(ReadingAidService.prototype, 'findAboveReadingBoxes')
                .mockImplementation((doc: Document) => {
                    askedDocuments.push(doc);
                    return [reading];
                });
            const service = buildTextMarkService(new FakeTextMarkReader([content]));

            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            const mark = Array.from(content.overlayer.element.children).find(isFilledWhite)!;
            const overlapArea = readNegativeShapes(mark).reduce((area, shape) => {
                const width = Math.min(shape.right, reading.right) - Math.max(shape.left, reading.left);
                const height = Math.min(shape.bottom, reading.bottom) - Math.max(shape.top, reading.top);
                return area + (width > 0 && height > 0 ? width * height : 0);
            }, 0);
            expect(askedDocuments.length).toBeGreaterThan(0);
            expect(askedDocuments.every((doc) => doc === content.doc)).toBe(true);
            expect(readNegativeShapes(mark)).not.toEqual([]);
            expect(overlapArea).toBe(0);
        });

        // the zhuyin the aid draws is inverted with the text, so
        // while it draws zhuyin in the document the mark reaches over its column.
        it.each([true, false])('the reading aid drawing zhuyin in the document is %s: the mark\'s '
            + 'right edge reaches the zhuyin column\'s outer edge only when it is', (isDrawingZhuyin) => {
            const content = createFakeLoadedContent<Overlayer>(SECTION_INDEX);
            jest.spyOn(ReadingAidService.prototype, 'isDrawingZhuyinInDocument', 'get').mockReturnValue(isDrawingZhuyin);
            const reader = new FakeTextMarkReader([content]);
            const service = buildTextMarkService(reader);

            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            // 丁戊己。 is x 40 to 80 of a 10 px font with no letter spacing.
            const sentenceBox = new DOMRect(40, 0, 40, 10);
            const columnRight = createReadingAidService(reader).findZhuyinColumnBox(sentenceBox, 10, 0).right;
            const mark = Array.from(content.overlayer.element.children).find(isFilledWhite)!;
            expect(columnRight).toBeGreaterThan(sentenceBox.right);
            expect(readNegativeShapes(mark).map((shape) => Math.round(shape.right * 100) / 100))
                .toEqual([Math.round(((isDrawingZhuyin ? columnRight : sentenceBox.right) + OUTSET) * 100) / 100]);
        });
    });

    describe('a theme change, the mark shown', () => {
        /** The bridge route Flutter sends the page colour on. */
        const PAGE_COLOUR_ROUTE = 'setPageColor';

        /** The variable on the outer page's root the frames read the page colour from. */
        const PAGE_COLOUR_VARIABLE = '--reader-page-color';

        function pushPageColour(colour: string): void {
            flutterChannelDataSource.receive(PAGE_COLOUR_ROUTE, colour);
        }

        afterEach(() => {
            document.documentElement.style.removeProperty(PAGE_COLOUR_VARIABLE);
        });

        it('a new page colour changes the variable and draws each mark again, once', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const preloaded = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([active, preloaded]));
            pushPageColour('rgba(255.0, 255.0, 255.0, 1.0)');
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            clearOverlayerCalls([active, preloaded]);

            pushPageColour('rgba(18.0, 18.0, 18.0, 1.0)');

            expect(document.documentElement.style.getPropertyValue(PAGE_COLOUR_VARIABLE))
                .toBe('rgba(18.0, 18.0, 18.0, 1.0)');
            expect([active, preloaded].map((content) => content.overlayer!.add.mock.calls.length)).toEqual([1, 1]);
            expect([active, preloaded].map(readMarkedTexts)).toEqual([['丁戊己。'], ['丁戊己。']]);
        });

        it('the outline colour is kept on the page', () => {
            buildTextMarkService(new FakeTextMarkReader([]));

            flutterChannelDataSource.receive('setMarkOutlineColor', 'rgb(1, 2, 3)');

            expect(document.documentElement.style.getPropertyValue('--reader-mark-outline-color')).toBe('rgb(1, 2, 3)');
        });

        it('a new page colour is told to its listeners once, before the marks are drawn again by it', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            clearOverlayerCalls([content]);
            const told: unknown[] = [];
            const noteColor = (): void => {
                told.push([service.pageColor?.value, content.overlayer!.add.mock.calls.length]);
            };
            service.addPageColorListener(noteColor);
            service.addPageColorListener(noteColor);

            expect(service.pageColor).toBeNull();
            pushPageColour('rgba(18.0, 18.0, 18.0, 1.0)');
            pushPageColour('rgba(18.0, 18.0, 18.0, 1.0)');

            expect(told).toEqual([['rgba(18.0, 18.0, 18.0, 1.0)', 0], ['rgba(18.0, 18.0, 18.0, 1.0)', 0]]);
        });

        describe('the fills and lines', () => {
            /** The service over [contents], what it colours again, and the frame it waits for. */
            function buildRecoloringService(contents: FakeLoadedContent<FakeOverlayer>[]): {
                service: TextMarkService; recolorMarks: jest.SpyInstance; showFrame: () => void;
            } {
                const repository = buildTextMarkColorRepository();
                const recolorMarks = jest.spyOn(repository, 'recolorMarks');
                const recolors: (() => void)[] = [];
                jest.spyOn(repository, 'recolorBeforeNextPaint').mockImplementation((recolor) => { recolors.push(recolor); });
                const reader = new FakeTextMarkReader(contents);
                return {
                    service: new TextMarkService(
                        new TextMarkHostRepositoryImpl(flutterChannelDataSource),
                        reader as any,
                        createReadingAidService(reader),
                        buildTextMarkDrawingRepository(),
                        repository,
                    ),
                    recolorMarks,
                    showFrame: () => recolors.splice(0).forEach((recolor) => recolor()),
                };
            }

            it.each<[string, (service: TextMarkService) => void]>([
                ['a page colour', () => pushPageColour('rgb(18, 18, 18)')],
                ['an outline colour', () => flutterChannelDataSource.receive('setMarkOutlineColor', 'rgb(1, 2, 3)')],
                ['every layer drawn again', (service) => service.redrawLayers()],
                ['a layer set', (service) => markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)])],
            ])('%s has them coloured again before the next paint, on every page with an overlayer', (_name, change) => {
                const content = createOverlayerContent(SECTION_INDEX);
                const preloaded = createOverlayerContent(OTHER_SECTION_INDEX);
                const bare = createOverlayerContent(OTHER_SECTION_INDEX);
                bare.overlayer = undefined;
                const { service, recolorMarks, showFrame } = buildRecoloringService([content, preloaded, bare]);

                change(service);

                expect(recolorMarks).not.toHaveBeenCalled();
                showFrame();
                expect(recolorMarks.mock.calls).toEqual([[[content.overlayer, preloaded.overlayer]]]);
            });

            it('a layer cleared has them coloured again, and one that shows nothing does not', () => {
                const { service, recolorMarks, showFrame } = buildRecoloringService([createOverlayerContent(SECTION_INDEX)]);
                markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
                showFrame();
                recolorMarks.mockClear();

                service.clearLayer(TextMarkLayerEnum.ReadAloud);
                showFrame();
                service.clearLayer(TextMarkLayerEnum.ReadAloud);
                showFrame();

                expect(recolorMarks).toHaveBeenCalledTimes(1);
            });

            it('every mark of one document is drawn again, and of no other', () => {
                const [content, other, bare] = [SECTION_INDEX, OTHER_SECTION_INDEX, OTHER_SECTION_INDEX].map(createOverlayerContent);
                bare.overlayer = undefined;
                const { service } = buildRecoloringService([content, other, bare]);
                const redraws = [content, other].map(({ overlayer }) => jest.spyOn(overlayer!, 'redraw').mockReturnValue());

                service.redrawMarksInDocument(content.doc);
                service.redrawMarksInDocument(bare.doc);
                service.redrawMarksInDocument(document.implementation.createHTMLDocument());

                expect(redraws.map(({ mock }) => mock.calls.length)).toEqual([1, 0]);
            });

            it('changes in one frame colour them once, and a later one again', () => {
                const { service, recolorMarks, showFrame } = buildRecoloringService([createOverlayerContent(SECTION_INDEX)]);

                service.redrawLayers();
                service.redrawLayers();
                showFrame();
                expect(recolorMarks).toHaveBeenCalledTimes(1);

                service.redrawLayers();
                showFrame();
                expect(recolorMarks).toHaveBeenCalledTimes(2);
            });
        });

        it('the same page colour again: nothing written, nothing drawn again', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            pushPageColour('rgba(255.0, 255.0, 255.0, 1.0)');
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            clearOverlayerCalls([content]);
            // Stands in for anything that set the root since: a second write
            // of the same colour would put it back.
            document.documentElement.style.setProperty(PAGE_COLOUR_VARIABLE, 'rgb(1, 2, 3)');

            pushPageColour('rgba(255.0, 255.0, 255.0, 1.0)');

            expect(document.documentElement.style.getPropertyValue(PAGE_COLOUR_VARIABLE)).toBe('rgb(1, 2, 3)');
            expect(countOverlayerChanges(content)).toBe(0);
        });

        it('a new page colour is written on the root of each section document a mark is drawn in too, '
            + 'and the marks are drawn again after that, as the colour behind them is chosen from it', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const preloaded = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([active, preloaded]));
            pushPageColour('rgba(255.0, 255.0, 255.0, 1.0)');
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            clearOverlayerCalls([active, preloaded]);
            const colorsAtDraw: string[] = [];
            [active, preloaded].forEach((content) => content.overlayer!.add.mockImplementation(() => {
                colorsAtDraw.push(content.doc.documentElement.style.getPropertyValue(PAGE_COLOUR_VARIABLE));
            }));

            pushPageColour('rgba(18.0, 18.0, 18.0, 1.0)');

            expect([active, preloaded].map((content) => content.doc.documentElement.style
                .getPropertyValue(PAGE_COLOUR_VARIABLE))).toEqual(['rgba(18.0, 18.0, 18.0, 1.0)', 'rgba(18.0, 18.0, 18.0, 1.0)']);
            expect(colorsAtDraw).toEqual(['rgba(18.0, 18.0, 18.0, 1.0)', 'rgba(18.0, 18.0, 18.0, 1.0)']);
        });
    });

    // The page colour Flutter paints behind the transparent WebView, which the
    // negative mark inverts (the page decides the negative's
    // colours). It lives once, as `--reader-page-color` on the outer page's
    // root; a section frame reads it only while a mark is drawn in it.
    describe('the page colour', () => {
        /** The bridge route Flutter sends the page colour on. */
        const PAGE_COLOUR_ROUTE = 'setPageColor';

        /** The variable on the outer page's root the frames read the page colour from. */
        const PAGE_COLOUR_VARIABLE = '--reader-page-color';

        /** A page colour, in the rgba() form the host writes. */
        const LIGHT_PAGE_COLOUR = 'rgba(255.0, 255.0, 255.0, 1.0)';

        /** Another page colour: a dark theme's. */
        const DARK_PAGE_COLOUR = 'rgba(18.0, 18.0, 18.0, 1.0)';

        /** Sends [colour] as the page colour, as Flutter does over the bridge. */
        function pushPageColour(colour: string): void {
            flutterChannelDataSource.receive(PAGE_COLOUR_ROUTE, colour);
        }

        /** The page colour the outer page's root carries; empty when it carries none. */
        function readPageColour(): string {
            return document.documentElement.style.getPropertyValue(PAGE_COLOUR_VARIABLE);
        }

        /** The page colour the root of the section document [doc] carries, which the colour behind its marks is chosen from; empty when none. */
        function readDocumentPageColour(doc: Document): string {
            return doc.documentElement.style.getPropertyValue(PAGE_COLOUR_VARIABLE);
        }

        /** The inline background colour of the frame [doc] is shown in. */
        function readFrameBackground(doc: Document): string {
            return (doc.defaultView!.frameElement as HTMLElement).style.getPropertyValue('background-color');
        }

        afterEach(() => {
            document.documentElement.style.removeProperty(PAGE_COLOUR_VARIABLE);
        });

        it('writes the colour on the outer page\'s root, and on no section document or frame no '
            + 'mark is drawn in', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const preloaded = createOverlayerContent(OTHER_SECTION_INDEX);
            buildTextMarkService(new FakeTextMarkReader([active, preloaded]));

            pushPageColour(DARK_PAGE_COLOUR);

            expect(readPageColour()).toBe(DARK_PAGE_COLOUR);
            expect([active, preloaded].map((content) => readDocumentPageColour(content.doc))).toEqual(['', '']);
            expect([active, preloaded].map((content) => readFrameBackground(content.doc))).toEqual(['', '']);
        });

        it('a document loaded since the colour came gets it on its root at the page change, '
            + 'with no layer set', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([content]);
            const service = buildTextMarkService(reader);
            pushPageColour(LIGHT_PAGE_COLOUR);
            const loadedLater = createOverlayerContent(OTHER_SECTION_INDEX);
            reader.loadedContents.push(loadedLater);

            service.drawInNewlyLoadedDocuments();

            expect(readDocumentPageColour(loadedLater.doc)).toBe(LIGHT_PAGE_COLOUR);
        });

        it('a mark drawn into a preloaded or voice document loaded since the last page change: '
            + 'its root has the colour before it comes into view', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([active]);
            const service = buildTextMarkService(reader);
            pushPageColour(LIGHT_PAGE_COLOUR);
            const voiceDocument = createOverlayerContent(OTHER_SECTION_INDEX);
            reader.loadedContents.push(voiceDocument);

            markReadAloud(service, [createSecondSentenceRange(OTHER_SECTION_INDEX)]);

            expect(readDocumentPageColour(voiceDocument.doc)).toBe(LIGHT_PAGE_COLOUR);
            expect(readMarkedTexts(voiceDocument)).toEqual(['丁戊己。']);
        });

        it('a mark drawn before Flutter sent a colour: no error, and the colour, once it comes, '
            + 'is written on that document\'s root', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));

            expect(() => markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)])).not.toThrow();
            pushPageColour(LIGHT_PAGE_COLOUR);

            expect(readDocumentPageColour(content.doc)).toBe(LIGHT_PAGE_COLOUR);
        });

        // Until a colour comes, the service writes nothing: what the root holds
        // already (stood in for by a value set by hand) is left as it is.
        it('a mark drawn before Flutter sent a colour: the variable the root holds is left as it is',
            () => {
                const content = createOverlayerContent(SECTION_INDEX);
                const service = buildTextMarkService(new FakeTextMarkReader([content]));
                content.doc.documentElement.style.setProperty(PAGE_COLOUR_VARIABLE, 'rgb(1, 2, 3)');

                markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

                expect(readDocumentPageColour(content.doc)).toBe('rgb(1, 2, 3)');
            });

        // The page colour is not recorded per document: it is written whenever one
        // is set, and the root holding it already is no reason to skip it.
        it('a mark drawn twice in the same document writes the colour on its root both times', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            pushPageColour(LIGHT_PAGE_COLOUR);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            const writtenFirst = readDocumentPageColour(content.doc);
            // Stands in for anything that set the root since: a second write
            // of the colour would put it back.
            content.doc.documentElement.style.setProperty(PAGE_COLOUR_VARIABLE, 'rgb(1, 2, 3)');

            markReadAloud(service, [createFirstSentenceRange(SECTION_INDEX)]);

            expect(writtenFirst).toBe(LIGHT_PAGE_COLOUR);
            expect(readDocumentPageColour(content.doc)).toBe(LIGHT_PAGE_COLOUR);
        });

        it('every page change writes the colour on the root of each loaded document, the ones '
            + 'that hold it already included', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            pushPageColour(LIGHT_PAGE_COLOUR);
            service.drawInNewlyLoadedDocuments();
            content.doc.documentElement.style.setProperty(PAGE_COLOUR_VARIABLE, 'rgb(1, 2, 3)');

            service.drawInNewlyLoadedDocuments();

            expect(readDocumentPageColour(content.doc)).toBe(LIGHT_PAGE_COLOUR);
        });

        it('a new colour after a document was drawn in is written on it, and the one after '
            + 'it again at the next page change', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            pushPageColour(LIGHT_PAGE_COLOUR);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            pushPageColour(DARK_PAGE_COLOUR);
            const afterNewColour = readDocumentPageColour(content.doc);
            content.doc.documentElement.style.setProperty(PAGE_COLOUR_VARIABLE, 'rgb(1, 2, 3)');
            service.drawInNewlyLoadedDocuments();

            expect(afterNewColour).toBe(DARK_PAGE_COLOUR);
            expect(readDocumentPageColour(content.doc)).toBe(DARK_PAGE_COLOUR);
        });

        it('the same colour sent twice is not written on a section document again: the second leaves '
            + 'its root as it is', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            pushPageColour(LIGHT_PAGE_COLOUR);
            const writtenFirst = readDocumentPageColour(content.doc);
            // Stands in for anything that set the root since: a second write
            // of the same colour would put it back.
            content.doc.documentElement.style.setProperty(PAGE_COLOUR_VARIABLE, 'rgb(1, 2, 3)');

            pushPageColour(LIGHT_PAGE_COLOUR);

            expect(writtenFirst).toBe(LIGHT_PAGE_COLOUR);
            expect(readDocumentPageColour(content.doc)).toBe('rgb(1, 2, 3)');
        });

        it('reading aloud before Flutter sent a page colour: no error, the marked document\'s frame '
            + 'reads the variable, and the variable gets its value when the colour comes', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));

            expect(() => markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)])).not.toThrow();
            const pageColourBeforePush = readPageColour();
            pushPageColour(LIGHT_PAGE_COLOUR);

            expect(pageColourBeforePush).toBe('');
            expect(readFrameBackground(content.doc)).toBe('var(--reader-page-color)');
            expect(readPageColour()).toBe(LIGHT_PAGE_COLOUR);
        });

        it('only the frame of the marked document reads the variable: a document of another '
            + 'section in view, and the preloaded and voice documents of that section, keep none', () => {
            const marked = createOverlayerContent(SECTION_INDEX);
            const otherInView = createOverlayerContent(OTHER_SECTION_INDEX);
            const preloaded = createOverlayerContent(OTHER_SECTION_INDEX);
            const voiceDocument = createOverlayerContent(OTHER_SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([otherInView, marked, preloaded, voiceDocument]));
            pushPageColour(LIGHT_PAGE_COLOUR);

            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            expect([marked, otherInView, preloaded, voiceDocument].map((content) => readFrameBackground(content.doc)))
                .toEqual(['var(--reader-page-color)', '', '', '']);
        });

        it('a document of the marked section with no overlayer yet: its frame keeps no '
            + 'background', () => {
            const bare = createBareContent(SECTION_INDEX);
            const marked = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([bare, marked]));

            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            expect([bare, marked].map((content) => readFrameBackground(content.doc)))
                .toEqual(['', 'var(--reader-page-color)']);
        });

        it('the mark moving to another section\'s document takes the background along', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const nextChapter = createOverlayerContent(OTHER_SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([active, nextChapter]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            markReadAloud(service, [createFirstSentenceRange(OTHER_SECTION_INDEX)]);

            expect([active, nextChapter].map((content) => readFrameBackground(content.doc)))
                .toEqual(['', 'var(--reader-page-color)']);
        });

        it('a document of the marked section loaded later reads the variable once the page '
            + 'change draws the mark in it', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const reader = new FakeTextMarkReader([content]);
            const service = buildTextMarkService(reader);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);
            const loadedLater = createOverlayerContent(SECTION_INDEX);
            reader.loadedContents.push(loadedLater);

            service.drawInNewlyLoadedDocuments();

            expect(readFrameBackground(loadedLater.doc)).toBe('var(--reader-page-color)');
        });

        it('clearing the layer takes the background off every frame it was on, and a reader '
            + 'highlight left there keeps none', () => {
            const active = createOverlayerContent(SECTION_INDEX);
            const preloaded = createOverlayerContent(SECTION_INDEX);
            const annotationRange = active.doc.createRange();
            annotationRange.selectNodeContents(active.doc.querySelector('#a')!.firstChild!);
            active.overlayer!.add('annotation', annotationRange, jest.fn(), { color: 'yellow' });
            const service = buildTextMarkService(new FakeTextMarkReader([active, preloaded]));
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            service.clearLayer(TextMarkLayerEnum.ReadAloud);

            expect([active, preloaded].map((content) => readFrameBackground(content.doc))).toEqual(['', '']);
        });

        it('a new page colour while the mark is shown: the frame still reads the variable, '
            + 'which carries the new colour', () => {
            const content = createOverlayerContent(SECTION_INDEX);
            const service = buildTextMarkService(new FakeTextMarkReader([content]));
            pushPageColour(LIGHT_PAGE_COLOUR);
            markReadAloud(service, [createSecondSentenceRange(SECTION_INDEX)]);

            pushPageColour(DARK_PAGE_COLOUR);

            expect([readFrameBackground(content.doc), readPageColour()])
                .toEqual(['var(--reader-page-color)', DARK_PAGE_COLOUR]);
        });

        it('the same colour sent twice is written once: the second leaves the root as it is', () => {
            buildTextMarkService(new FakeTextMarkReader([]));
            pushPageColour(LIGHT_PAGE_COLOUR);
            // Stands in for anything that set the root since: a second write
            // of the same colour would put it back.
            document.documentElement.style.setProperty(PAGE_COLOUR_VARIABLE, 'rgb(1, 2, 3)');

            pushPageColour(LIGHT_PAGE_COLOUR);

            expect(readPageColour()).toBe('rgb(1, 2, 3)');
        });

        it('a new colour after the same one twice is written', () => {
            buildTextMarkService(new FakeTextMarkReader([]));
            pushPageColour(LIGHT_PAGE_COLOUR);
            pushPageColour(LIGHT_PAGE_COLOUR);

            pushPageColour(DARK_PAGE_COLOUR);

            expect(readPageColour()).toBe(DARK_PAGE_COLOUR);
        });

        it.each<[string, unknown]>([
            ['a number', 42],
            ['an empty string', ''],
            ['an object', { color: LIGHT_PAGE_COLOUR }],
        ])('a payload that is %s is logged and leaves the page colour as it was', (_, payload) => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            try {
                buildTextMarkService(new FakeTextMarkReader([]));
                pushPageColour(LIGHT_PAGE_COLOUR);

                flutterChannelDataSource.receive(PAGE_COLOUR_ROUTE, payload);

                expect(warn).toHaveBeenCalledWith('setPageColor: malformed payload');
                expect(readPageColour()).toBe(LIGHT_PAGE_COLOUR);
            } finally {
                warn.mockRestore();
            }
        });
    });
});
