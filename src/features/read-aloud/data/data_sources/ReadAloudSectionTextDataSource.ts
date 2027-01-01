import { ReadAloudBlockSentencesEntity } from '../../domain/entities/ReadAloudBlockSentencesEntity';
import { ReadAloudBlockTextSliceEntity } from '../../domain/entities/ReadAloudBlockTextSliceEntity';
import { ReadAloudCfiTextPositionEntity } from '../../domain/entities/ReadAloudCfiTextPositionEntity';
import { ReadAloudCodePointRangeEntity } from '../../domain/entities/ReadAloudCodePointRangeEntity';
import { ReadAloudElementRangeEntity } from '../../domain/entities/ReadAloudElementRangeEntity';
import { ReadAloudElementRangesEntity } from '../../domain/entities/ReadAloudElementRangesEntity';
import { ReadAloudOffsetInRangeEntity } from '../../domain/entities/ReadAloudOffsetInRangeEntity';
import type { ReadAloudSectionTextEntity } from '../../domain/entities/ReadAloudSectionTextEntity';
import { ReadAloudSentenceBeforeEntity } from '../../domain/entities/ReadAloudSentenceBeforeEntity';
import { ReadAloudSentenceEntity } from '../../domain/entities/ReadAloudSentenceEntity';
import { ReadAloudSentencePlaceEntity } from '../../domain/entities/ReadAloudSentencePlaceEntity';
import { ReadAloudSentenceSpanEntity } from '../../domain/entities/ReadAloudSentenceSpanEntity';
import { ReadAloudSentencesEntity } from '../../domain/entities/ReadAloudSentencesEntity';
import type { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import type { BookTextBlockEntity } from '../../../../core/book-text/domain/entities/BookTextBlockEntity';
import { BookTextPositionEntity } from '../../../../core/book-text/domain/entities/BookTextPositionEntity';
import type { BookTextReadingEntity } from '../../../../core/book-text/domain/entities/BookTextReadingEntity';
import { ReadingAidReadingEntity } from '../../../reading-aid/domain/entities/ReadingAidReadingEntity';

/** A CFI as foliate writes it, the path inside `epubcfi(…)`. */
const CFI_PATTERN = /^epubcfi\((.*)\)$/;

/** Control characters that read as a space once cleaned. */
const SPACED_CONTROLS: ReadonlySet<string> = new Set(['\t', '\v', '\f', '\r', '\u0085']);

/**
 * The code points the cleaning removes: C0 and C1 controls, lone surrogates,
 * the three private-use areas, U+FFFE and U+FFFF.
 */
const REMOVED_RANGES: readonly ReadAloudCodePointRangeEntity[] = [
    new ReadAloudCodePointRangeEntity(0x0, 0x1f),
    new ReadAloudCodePointRangeEntity(0x7f, 0x9f),
    new ReadAloudCodePointRangeEntity(0xd800, 0xdfff),
    new ReadAloudCodePointRangeEntity(0xe000, 0xf8ff),
    new ReadAloudCodePointRangeEntity(0xfffe, 0xffff),
    new ReadAloudCodePointRangeEntity(0xf0000, 0xffffd),
    new ReadAloudCodePointRangeEntity(0x100000, 0x10fffd),
];

const FULL_WIDTH_END_MARKS: ReadonlySet<string> = new Set(['。', '！', '？']);
const ASCII_END_MARKS: ReadonlySet<string> = new Set(['!', '?', '.']);
const CLOSING_MARKS: ReadonlySet<string> = new Set(['」', '』', '）', ')', '”', '’', '"', '\'', '】', ']']);

/**
 * The whitespace a sentence is trimmed of and an ASCII end mark is cut at:
 * Unicode 6.3 White_Space plus U+FEFF, less the controls the cleaning has
 * already turned into a space. The set must not change, since the host keys
 * its audio by the sentence text. JavaScript's `trim` and `\s` follow the
 * engine's Unicode version and leave out U+0085, so the set is spelled out.
 */
const SPACE = /[\n\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]/u;

/**
 * A letter or a digit, as the engine's Unicode data classes it; a sentence
 * with neither is not read.
 */
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/**
 * The read text of a section's laid-out document, as a read-aloud voice
 * reads it: its sentences, where an element's read characters lie, how many
 * lie between two places, and the CFI of each. Every request hands it a
 * {@link ReadAloudSectionTextEntity}: the document, its read blocks and what
 * the request has learnt of them, so a request never pays twice for a
 * sibling list or a block a measure has read.
 *
 * A place is a `Range` in the same document, from a CFI, and counts from its
 * start. It is placed among the read characters by comparing it with the text
 * nodes themselves, since a CFI names a place in the DOM, not in the read
 * text: a character counts as after it from the place's own position on.
 *
 * Sentences: blocks are cut into sentences only as the request reaches them:
 * a window from the middle of a long section cuts the blocks it gives and
 * the next one that has a sentence, and the blocks back to the previous one
 * that has a sentence, never the whole section.
 *
 * The cut must not change: the host keys its audio by the sentence text, so a
 * sentence cut differently no longer finds its audio.
 * `test/fixtures/sentence_splitter/sentence_cases.json` pins the cut: each
 * row is a text and the sentences it must cut into, and the cut's tests
 * check every row. The text is cleaned first: a tab, vertical tab, form feed,
 * carriage return or U+0085 becomes a space; every other control character,
 * lone surrogate, private-use character and U+FFFE / U+FFFF is removed; a
 * line break stays. Everything else stays, the last plane's noncharacters
 * included. A line break always ends a sentence: a heading with no end mark
 * is its own sentence, never the start of the paragraph after it. Within a
 * line, a sentence ends after `。！？`, or after an ASCII `.!?` followed by a
 * space, a closing mark or the end of the line; closing marks and further end
 * marks right after it stay with it. A sentence is never cut inside, however
 * long. Sentences are trimmed, and one with no letter or digit (`◇◆◇`,
 * `……。`) is dropped.
 *
 * Measures read the same blocks the sentences are cut from and write CFIs
 * the same way, so their CFIs compare directly with a sentence's, and count
 * as a sentence's `readFromOffset` does: UTF-16 code units of the cleaned
 * text.
 *
 * A CFI is the same string `view.getCFI(index, range)` gives for a range
 * collapsed there. foliate's `fromRange` re-reads a node's whole sibling
 * list, and each ancestor's, for every position it is asked about, so a
 * section of N sibling blocks costs N² steps; its `nodeToParts` and
 * `indexChildNodes` (`foliate-js/epubcfi.js`) are private to that module and
 * cannot be handed a cache. This reads each sibling list once per request,
 * by the same rules: only element and character-data children count;
 * elements take the even steps from 2 and the text between two elements one
 * odd step, its nodes joined so an offset counts from the chunk's first; the
 * path stops below the document element, and an element's `id` is written in
 * brackets with foliate's escaping.
 */
export class ReadAloudSectionTextDataSource {
    constructor(private readonly _bookTextBlockDataSource: BookTextBlockDataSource) {}

    /**
     * The reply to [requestId]: up to [count] sentences of [section] from the
     * one holding the first read character not before [point], or from the
     * section's first sentence when [point] is null, each with the book's own ruby when
     * [withReadings]. A read character belongs
     * to a sentence, so a point in the blank between two sentences, or in a
     * symbol-only sentence that is dropped, starts at the next sentence.
     */
    buildSentencesReply(
        requestId: string,
        section: ReadAloudSectionTextEntity,
        point: Range | null,
        count: number,
        withReadings: boolean,
    ): ReadAloudSentencesEntity {
        const start = point === null
            ? this._findFirstSentenceFrom(section, 0)
            : this._findSentenceStartingAt(section, point);
        if (start === null) {
            return new ReadAloudSentencesEntity(requestId, [], 0, false, true);
        }
        const sentences: ReadAloudSentenceEntity[] = [];
        let next: ReadAloudSentencePlaceEntity | null = start;
        while (next !== null && sentences.length < count) {
            const sentence = this._buildSentence(section, next);
            sentences.push(withReadings
                ? sentence.replaceReadings(this._listRubies(next))
                : sentence);
            next = this._findNextSentence(section, next);
        }
        return new ReadAloudSentencesEntity(
            requestId,
            sentences,
            point === null ? 0 : this._measureReadFromOffset(start, point),
            this._isSectionFirstSentence(section, start),
            next === null,
        );
    }

    /**
     * The reply to [requestId]: the last sentence of [section] that starts
     * before [point] — the one ending at or before it, or the one running
     * across it — or the section's last sentence when [point] is null.
     */
    buildSentenceBeforeReply(
        requestId: string,
        section: ReadAloudSectionTextEntity,
        point: Range | null,
    ): ReadAloudSentenceBeforeEntity {
        const place = point === null
            ? this._findLastSentenceBefore(section, section.blocks.length)
            : this._findLastSentenceStartingBefore(section, point);
        if (place === null) {
            return new ReadAloudSentenceBeforeEntity(requestId, null, false);
        }
        return new ReadAloudSentenceBeforeEntity(
            requestId,
            this._buildSentence(section, place),
            this._isSectionFirstSentence(section, place),
        );
    }

    /**
     * The reply to [requestId]: the range of each element [elementIds]
     * names in [section], in order.
     */
    buildElementRangesReply(
        requestId: string,
        section: ReadAloudSectionTextEntity,
        elementIds: readonly string[],
    ): ReadAloudElementRangesEntity {
        return new ReadAloudElementRangesEntity(
            requestId,
            elementIds.map((elementId) => this._findElementRange(section, elementId)),
        );
    }

    /**
     * The reply to [requestId]: how many read characters of [section] lie
     * from [start] up to [point], or up to [end] when [point] is past it.
     */
    buildOffsetInRangeReply(
        requestId: string,
        section: ReadAloudSectionTextEntity,
        start: Range,
        end: Range,
        point: Range,
    ): ReadAloudOffsetInRangeEntity {
        // `compareBoundaryPoints` gives 1 exactly for a place after [end]; at
        // [end] itself either range counts the same.
        const until = point.compareBoundaryPoints(Range.START_TO_START, end) === 1 ? end : point;
        return new ReadAloudOffsetInRangeEntity(
            requestId,
            this._countCleaned(this._sliceBetween(
                section.blocks,
                start,
                until,
                (index) => this._readBlockOnce(section, index),
            )),
        );
    }

    /**
     * The read characters of [blocks] from the first not before [start] to
     * the first not before [end], in order. A start past a block's read text
     * counts from the next one's first character.
     */
    listCharactersBetween(
        blocks: readonly BookTextBlockEntity[],
        start: Range,
        end: Range,
    ): BookTextPositionEntity[] {
        return this._sliceBetween(
            blocks,
            start,
            end,
            (index) => this._bookTextBlockDataSource.readBlock(blocks[index]),
        ).flatMap((slice) => slice.reading.positions.slice(slice.startOffset, slice.endOffset));
    }

    private _findSentenceStartingAt(
        section: ReadAloudSectionTextEntity,
        point: Range,
    ): ReadAloudSentencePlaceEntity | null {
        const blockIndex = this._findLastBlockStartingBefore(point, section.blocks);
        if (blockIndex >= 0) {
            const block = this._cutBlock(section, blockIndex);
            const { positions } = block.reading;
            // The first sentence whose last character is not before the point.
            const spanIndex = this._countBefore(
                point,
                block.spans.length,
                (index) => positions[block.spans[index].endOffset - 1],
            );
            if (spanIndex < block.spans.length) {
                return new ReadAloudSentencePlaceEntity(block, spanIndex);
            }
        }
        return this._findFirstSentenceFrom(section, blockIndex + 1);
    }

    /**
     * Where in [place]'s sentence text, in UTF-16 code units, to read from:
     * past its characters before [point]. A sentence of a block after the
     * point has none before it and is read whole.
     */
    private _measureReadFromOffset(place: ReadAloudSentencePlaceEntity, point: Range): number {
        const { span } = place;
        const { positions, text } = place.block.reading;
        const before = this._countBefore(
            point,
            span.endOffset - span.startOffset,
            (index) => positions[span.startOffset + index],
        );
        // The sentence's text is cleaned, so a character the cleaning
        // removed before the point does not count.
        return this._cleanText(text.slice(span.startOffset, span.startOffset + before)).length;
    }

    private _findLastSentenceStartingBefore(
        section: ReadAloudSectionTextEntity,
        point: Range,
    ): ReadAloudSentencePlaceEntity | null {
        const blockIndex = this._findLastBlockStartingBefore(point, section.blocks);
        if (blockIndex >= 0) {
            const block = this._cutBlock(section, blockIndex);
            const { positions } = block.reading;
            const spanIndex = this._countBefore(
                point,
                block.spans.length,
                (index) => positions[block.spans[index].startOffset],
            ) - 1;
            if (spanIndex >= 0) {
                return new ReadAloudSentencePlaceEntity(block, spanIndex);
            }
        }
        return this._findLastSentenceBefore(section, blockIndex);
    }

    private _findNextSentence(
        section: ReadAloudSectionTextEntity,
        place: ReadAloudSentencePlaceEntity,
    ): ReadAloudSentencePlaceEntity | null {
        return place.spanIndex + 1 < place.block.spans.length
            ? new ReadAloudSentencePlaceEntity(place.block, place.spanIndex + 1)
            : this._findFirstSentenceFrom(section, place.block.index + 1);
    }

    /** Whether no sentence of [section] comes before [place]'s. */
    private _isSectionFirstSentence(
        section: ReadAloudSectionTextEntity,
        place: ReadAloudSentencePlaceEntity,
    ): boolean {
        return place.spanIndex === 0
            && this._findLastSentenceBefore(section, place.block.index) === null;
    }

    /** The first sentence of block [blockIndex] of [section] or a later one. */
    private _findFirstSentenceFrom(
        section: ReadAloudSectionTextEntity,
        blockIndex: number,
    ): ReadAloudSentencePlaceEntity | null {
        for (let index = blockIndex; index < section.blocks.length; index += 1) {
            const block = this._cutBlock(section, index);
            if (block.spans.length > 0) {
                return new ReadAloudSentencePlaceEntity(block, 0);
            }
        }
        return null;
    }

    /** The last sentence of a block of [section] before block [blockIndex]. */
    private _findLastSentenceBefore(
        section: ReadAloudSectionTextEntity,
        blockIndex: number,
    ): ReadAloudSentencePlaceEntity | null {
        for (let index = blockIndex - 1; index >= 0; index -= 1) {
            const block = this._cutBlock(section, index);
            if (block.spans.length > 0) {
                return new ReadAloudSentencePlaceEntity(block, block.spans.length - 1);
            }
        }
        return null;
    }

    private _cutBlock(
        section: ReadAloudSectionTextEntity,
        index: number,
    ): ReadAloudBlockSentencesEntity {
        const reading = this._bookTextBlockDataSource.readBlock(section.blocks[index]);
        return new ReadAloudBlockSentencesEntity(
            index,
            reading,
            this._splitSentences(reading.text),
        );
    }

    /**
     * [place]'s sentence. The cut's offsets index the block's read text,
     * each of whose code units has its place in the DOM; the end is the place
     * after the last code unit.
     */
    private _buildSentence(
        section: ReadAloudSectionTextEntity,
        place: ReadAloudSentencePlaceEntity,
    ): ReadAloudSentenceEntity {
        const { span } = place;
        const { positions } = place.block.reading;
        const last = positions[span.endOffset - 1];
        return new ReadAloudSentenceEntity(
            span.text,
            this._writeCfi(section, positions[span.startOffset]),
            this._writeCfi(section, new BookTextPositionEntity(last.node, last.offset + 1)),
        );
    }

    /**
     * The book's own ruby over [place]'s sentence, placed in its cleaned text;
     * none over a base cleaning takes away, as it does a private-use character.
     */
    private _listRubies({ block, span }: ReadAloudSentencePlaceEntity): ReadingAidReadingEntity[] {
        const { text } = block.reading;
        return this._bookTextBlockDataSource
            .listRubies(block.reading, span.startOffset, span.endOffset)
            .map(({ startOffset, endOffset, reading }) => new ReadingAidReadingEntity(
                this._cleanText(text.slice(span.startOffset, startOffset)).length,
                this._cleanText(text.slice(startOffset, endOffset)).length,
                reading,
                true,
            ))
            .filter(({ length }) => length > 0);
    }

    /** Null when [section] has no element [elementId], or none of its text is read. */
    private _findElementRange(
        section: ReadAloudSectionTextEntity,
        elementId: string,
    ): ReadAloudElementRangeEntity | null {
        const { doc } = section;
        const element = doc.getElementById(elementId);
        if (element === null) {
            return null;
        }
        const start = doc.createRange();
        start.setStart(element, 0);
        const end = doc.createRange();
        end.setStart(element, element.childNodes.length);
        const slices = this._sliceBetween(
            section.blocks,
            start,
            end,
            (index) => this._readBlockOnce(section, index),
        );
        if (slices.length === 0) {
            return null;
        }
        const first = slices[0];
        const last = slices[slices.length - 1];
        const lastPosition = last.reading.positions[last.endOffset - 1];
        return new ReadAloudElementRangeEntity(
            elementId,
            this._writeCfi(section, first.reading.positions[first.startOffset]),
            this._writeCfi(
                section,
                new BookTextPositionEntity(lastPosition.node, lastPosition.offset + 1),
            ),
            this._countCleaned(slices),
        );
    }

    /**
     * The read characters of [blocks] from [start] up to [end], one slice per
     * block that holds some, each block read by [readBlockAt]. Blocks follow
     * one another in document order, each one's text nodes before the next
     * one's first, so only the blocks from the last one starting before
     * [start] to the last one starting before [end] can hold any; a block's
     * positions are in document order too, so the ones between the two places
     * are one run.
     */
    private _sliceBetween(
        blocks: readonly BookTextBlockEntity[],
        start: Range,
        end: Range,
        readBlockAt: (index: number) => BookTextReadingEntity,
    ): ReadAloudBlockTextSliceEntity[] {
        const lastIndex = this._findLastBlockStartingBefore(end, blocks);
        const slices: ReadAloudBlockTextSliceEntity[] = [];
        for (let index = Math.max(0, this._findLastBlockStartingBefore(start, blocks));
            index <= lastIndex;
            index += 1) {
            const reading = readBlockAt(index);
            const { positions } = reading;
            const startOffset = this._countBefore(start, positions.length, (at) => positions[at]);
            const endOffset = this._countBefore(end, positions.length, (at) => positions[at]);
            if (startOffset < endOffset) {
                slices.push(new ReadAloudBlockTextSliceEntity(reading, startOffset, endOffset));
            }
        }
        return slices;
    }

    /** How many UTF-16 code units [slices] hold once cleaned, as a sentence's text is. */
    private _countCleaned(slices: readonly ReadAloudBlockTextSliceEntity[]): number {
        return slices.reduce(
            (count, { reading, startOffset, endOffset }) => count
                + this._cleanText(reading.text.slice(startOffset, endOffset)).length,
            0,
        );
    }

    /** Block [index] of [section]'s read text, read once per request. */
    private _readBlockOnce(
        section: ReadAloudSectionTextEntity,
        index: number,
    ): BookTextReadingEntity {
        let reading = section.readings.get(index);
        if (reading === undefined) {
            reading = this._bookTextBlockDataSource.readBlock(section.blocks[index]);
            section.readings.set(index, reading);
        }
        return reading;
    }

    /** The index of the last of [blocks] that starts before [point]; -1 when none does. */
    private _findLastBlockStartingBefore(
        point: Range,
        blocks: readonly BookTextBlockEntity[],
    ): number {
        return this._countBefore(
            point,
            blocks.length,
            (index) => new BookTextPositionEntity(blocks[index].first, 0),
        ) - 1;
    }

    /**
     * How many of the [count] positions [readPositionAt] gives, in document
     * order, lie before [point]. Those that do come first, so the count is
     * found by halving: a point deep in a long section is compared with
     * about log2 of the positions, not with every one before it.
     */
    private _countBefore(
        point: Range,
        count: number,
        readPositionAt: (index: number) => BookTextPositionEntity,
    ): number {
        let before = 0;
        let notBefore = count;
        while (before < notBefore) {
            const middle = Math.floor((before + notBefore) / 2);
            const { node, offset } = readPositionAt(middle);
            // `comparePoint` gives -1 exactly for a place before the range's start.
            if (point.comparePoint(node, offset) === -1) {
                before = middle + 1;
            } else {
                notBefore = middle;
            }
        }
        return before;
    }

    /** The CFI of the character at [offset] in [node], in [section]. */
    private _writeCfi(
        section: ReadAloudSectionTextEntity,
        { node, offset }: BookTextPositionEntity,
    ): string {
        if (!section.textPositions.has(node)) {
            this._readChildren(section, node.parentNode as Element);
        }
        const { path, chunkOffset } = section.textPositions
            .get(node) as ReadAloudCfiTextPositionEntity;
        return this._joinIndirection(section.sectionCfi, `${path}:${chunkOffset + offset}`);
    }

    /**
     * [localPath] after [sectionCfi], past an indirection step: foliate's
     * `joinIndir` (`foliate-js/epubcfi.js`), which unwraps each part from
     * `epubcfi(…)`, joins them with `!` and wraps the whole again.
     */
    private _joinIndirection(sectionCfi: string, localPath: string): string {
        const base = CFI_PATTERN.exec(sectionCfi)?.[1] ?? sectionCfi;
        return `epubcfi(${base}!${localPath})`;
    }

    private _findPath(section: ReadAloudSectionTextEntity, element: Element): string {
        if (element === element.ownerDocument.documentElement) {
            return '';
        }
        if (!section.elementPaths.has(element)) {
            this._readChildren(section, element.parentNode as Element);
        }
        return section.elementPaths.get(element) as string;
    }

    /** Notes in [section] the path of each child of [parent]. */
    private _readChildren(section: ReadAloudSectionTextEntity, parent: Element): void {
        const parentPath = this._findPath(section, parent);
        // foliate's virtual "before" step.
        let step = 0;
        let chunkLength = 0;
        parent.childNodes.forEach((child) => {
            if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) {
                if (step % 2 === 0) {
                    step += 1;
                    chunkLength = 0;
                }
                section.textPositions.set(child, new ReadAloudCfiTextPositionEntity(`${parentPath}/${step}`, chunkLength));
                chunkLength += (child as CharacterData).data.length;
            } else if (child.nodeType === Node.ELEMENT_NODE) {
                // Two elements in a row have an empty chunk between them.
                step += step % 2 === 0 ? 2 : 1;
                const { id } = child as Element;
                section.elementPaths.set(
                    child,
                    `${parentPath}/${step}${id ? `[${id.replace(/[\^[\](),;=]/g, '^$&')}]` : ''}`,
                );
            }
        });
    }

    /**
     * [text] cut into the sentences read aloud, one audio clip each, as the
     * class comment says.
     */
    private _splitSentences(text: string): ReadAloudSentenceSpanEntity[] {
        const sentences: ReadAloudSentenceSpanEntity[] = [];
        // The current sentence runs from [start] to [end] in [text]: from its
        // first character that the cleaning keeps and that is no whitespace
        // to its last one, so it is already trimmed; [start] is null until it
        // has one. Every character is judged as the cleaning leaves it, and
        // a removed one is skipped. Once [isEnded], the sentence takes only
        // closing and end marks, and the next other character starts a new
        // one. A line break is never such a mark, so it ends the sentence
        // before it; being whitespace, it lies in neither.
        let start: number | null = null;
        let end = 0;
        let isEnded = false;
        let isAfterAsciiEnd = false;
        let offset = 0;
        for (const char of text) {
            const cleanedChar = this._cleanChar(char);
            if (cleanedChar !== null) {
                if (this._isEndedBefore(cleanedChar, isAfterAsciiEnd)) {
                    isEnded = true;
                }
                if (this._isStartOfNext(isEnded, cleanedChar)) {
                    this._addSentence(sentences, text, start, end);
                    start = null;
                    isEnded = false;
                }
                if (!SPACE.test(cleanedChar)) {
                    start ??= offset;
                    end = offset + char.length;
                }
                if (FULL_WIDTH_END_MARKS.has(cleanedChar)) {
                    isEnded = true;
                }
                isAfterAsciiEnd = ASCII_END_MARKS.has(cleanedChar);
            }
            offset += char.length;
        }
        this._addSentence(sentences, text, start, end);
        return sentences;
    }

    /**
     * Whether [char] ends the sentence before it: a line break, or a space or
     * closing mark after an ASCII end mark.
     */
    private _isEndedBefore(char: string, isAfterAsciiEnd: boolean): boolean {
        return char === '\n'
            || (isAfterAsciiEnd && (SPACE.test(char) || CLOSING_MARKS.has(char)));
    }

    /**
     * Whether [char] starts a new sentence: the one before it is ended and
     * [char] is no trailing mark.
     */
    private _isStartOfNext(isEnded: boolean, char: string): boolean {
        return isEnded && !this._isTrailingMark(char);
    }

    private _isTrailingMark(char: string): boolean {
        return FULL_WIDTH_END_MARKS.has(char)
            || ASCII_END_MARKS.has(char)
            || CLOSING_MARKS.has(char);
    }

    /**
     * Adds the sentence from [start] to [end] (exclusive) in [text] to
     * [sentences], unless it has no character but whitespace ([start] is
     * null) or holds no letter or digit.
     */
    private _addSentence(
        sentences: ReadAloudSentenceSpanEntity[],
        text: string,
        start: number | null,
        end: number,
    ): void {
        if (start === null) {
            return;
        }
        const sentenceText = this._cleanText(text.slice(start, end));
        if (LETTER_OR_DIGIT.test(sentenceText)) {
            sentences.push(new ReadAloudSentenceSpanEntity(sentenceText, start, end));
        }
    }

    /**
     * [text] cleaned for reading aloud, as the class comment says. The host
     * keys its audio by the sentence as cleaned here, so the cleaning must
     * not change.
     */
    private _cleanText(text: string): string {
        let cleaned = '';
        for (const char of text) {
            cleaned += this._cleanChar(char) ?? '';
        }
        return cleaned;
    }

    /**
     * Returns [char], one code point (a lone surrogate counts as one), as it
     * is read: itself or a single space. Returns null when the cleaning
     * removes it.
     */
    private _cleanChar(char: string): string | null {
        if (char === '\n') {
            return char;
        }
        if (SPACED_CONTROLS.has(char)) {
            return ' ';
        }
        return this._isRemoved(char.codePointAt(0) as number) ? null : char;
    }

    private _isRemoved(codePoint: number): boolean {
        return REMOVED_RANGES.some((range) => range.contains(codePoint));
    }
}
