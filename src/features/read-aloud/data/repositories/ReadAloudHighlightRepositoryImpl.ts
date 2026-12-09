import type { ReadAloudHighlightEntity } from '../../domain/entities/ReadAloudHighlightEntity';
import { ReadAloudPageTurnEntity } from '../../domain/entities/ReadAloudPageTurnEntity';
import { ReadAloudPageTurnsEntity } from '../../domain/entities/ReadAloudPageTurnsEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { ReadAloudHighlightedSentenceEntity } from '../../domain/entities/ReadAloudHighlightedSentenceEntity';
import { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import { ReadAloudTextPointLocator } from '../../domain/services/read-aloud/ReadAloudTextPointLocator';
import { TextMarkLayerEnum } from '../../../text-mark/domain/entities/TextMarkLayerEnum';
import { TextMarkRangeEntity } from '../../../text-mark/domain/entities/TextMarkRangeEntity';
import { TextMarkStyleEnum } from '../../../text-mark/domain/entities/TextMarkStyleEnum';
import { ReadAloudPageFollowDataSource } from '../data_sources/ReadAloudPageFollowDataSource';
import type { ReadAloudHighlightRepository } from '../../domain/repositories/ReadAloudHighlightRepository';
import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
import type { TextMarkService } from '../../../text-mark/domain/services/TextMarkService';
import type { BookTextPositionEntity } from '../../../../core/book-text/domain/entities/BookTextPositionEntity';

/** What the container hands a `ReadAloudHighlightRepositoryImpl`. */
export interface ReadAloudHighlightRepositoryImplDependencies {
    readonly foliateReaderRepository: FoliateReaderRepository;
    readonly textMarkService: TextMarkService;
    readonly bookTextDocumentRepository: BookTextDocumentRepository;
}

/**
 * Marks what a read-aloud voice is reading, as the read-aloud layer of
 * `TextMarkService`: a sentence, or the element the recorded voice reads, as the
 * negative of its text, and gives `ReadAloudService` where it goes on to a later page.
 *
 * - {@link highlightAsync} ({@link ReadAloudHighlightEntity}): replaces any
 *   earlier highlight, brings the page to the sentence's first character
 *   (the element's, when it names one) and resolves to the
 *   `ReadAloudPageTurnsEntity`, measured over the sentence or the whole
 *   element, or to null when it was replaced or cleared first. One that
 *   names the element marked already leaves the mark and the page as they
 *   are and is only answered; a sentence sent again is
 *   marked and followed again, which brings the page back to its start.
 *   Each one that resolves and marks anew tells the preload coordinator the
 *   section the voice reads, which it keeps laid out; one of the element
 *   marked already is in the section it was told last.
 * - {@link clearHighlight}: removes it, and tells the coordinator read-aloud
 *   ended.
 *
 * The mark moves with a relayout by itself (`TextMarkService` keeps it on
 * its text), but the pages the text spans do not: once the layout settles
 * they are measured again ({@link remeasureAsync}).
 */
export class ReadAloudHighlightRepositoryImpl implements ReadAloudHighlightRepository {
    private readonly _foliateReaderRepository: FoliateReaderRepository;
    private readonly _textMarkService: TextMarkService;
    private readonly _readAloudPageFollower: ReadAloudPageFollowDataSource;
    private readonly _bookTextDocumentRepository: BookTextDocumentRepository;
    private readonly _blockReader = new BookTextBlockDataSource();

    private _sentence: ReadAloudHighlightedSentenceEntity | null = null;

    /**
     * The latest page move bringing what {@link _sentence} marks into view;
     * resolved once it has landed. A highlight marking the same thing waits
     * for it rather than moving the page again.
     */
    private _markArrival: Promise<void> = Promise.resolve();

    constructor({
        foliateReaderRepository,
        textMarkService,
        bookTextDocumentRepository,
    }: ReadAloudHighlightRepositoryImplDependencies) {
        this._foliateReaderRepository = foliateReaderRepository;
        this._textMarkService = textMarkService;
        this._readAloudPageFollower = new ReadAloudPageFollowDataSource(foliateReaderRepository);
        this._bookTextDocumentRepository = bookTextDocumentRepository;
    }

    /**
     * The layout settled: brings the page back to the highlighted sentence's
     * first character and measures where it turns a page now, as the first
     * answer does. Resolves to that measure, or to null once it is settled
     * that none is wanted.
     */
    async remeasureAsync(): Promise<ReadAloudPageTurnsEntity | null> {
        const sentence = this._sentence;
        if (sentence === null) {
            return null;
        }
        this._markArrival = this._followAsync(sentence);
        await this._markArrival;
        // Replaced or cleared while the page moved: its measure is not wanted.
        if (!this._isCurrentSentence(sentence)) {
            return null;
        }
        const doc = this._findActiveDocumentOf(sentence);
        // Not brought back into view: Dart keeps the turns it was given,
        // which an answer of no turns would wipe out.
        if (doc === null) {
            return null;
        }
        return this._measureCurrentAsync(sentence, doc);
    }

    /**
     * Marks [highlight] and brings the page to it. Resolves to where it turns
     * a page, once the page moved; to null when it was replaced or cleared
     * meanwhile, or is unreadable.
     */
    async highlightAsync(
        highlight: ReadAloudHighlightEntity,
    ): Promise<ReadAloudPageTurnsEntity | null> {
        const sentence = this._resolveSentence(highlight);
        if (sentence !== null && this._isElementMarkedAlready(sentence)) {
            // Several sentences of one element: the mark and the page stay,
            // and the answer names this sentence.
            this._sentence = sentence;
            return this._answerOnArrivalAsync(sentence);
        }
        this._clear();
        if (sentence === null) {
            console.warn('readAloudHighlight: unreadable position');
            return null;
        }
        this._sentence = sentence;
        this._foliateReaderRepository.followVoiceSection(sentence.range.sectionIndex);
        this._mark(sentence);
        this._markArrival = this._followAsync(sentence);
        return this._answerOnArrivalAsync(sentence);
    }

    /**
     * [highlight] resolved in the book; null when foliate cannot read either
     * position, or when they name two sections.
     */
    private _resolveSentence(
        highlight: ReadAloudHighlightEntity,
    ): ReadAloudHighlightedSentenceEntity | null {
        const { view } = this._foliateReaderRepository;
        let start: ReturnType<typeof view.resolveCFI>;
        let end: ReturnType<typeof view.resolveCFI>;
        try {
            start = view.resolveCFI(highlight.startCfi);
            end = view.resolveCFI(highlight.endCfi);
        } catch {
            // foliate throws untyped errors for a CFI it cannot parse; the
            // highlight stays cleared and Dart gets no answer for it.
            return null;
        }
        if (start.index !== end.index) {
            return null;
        }
        return new ReadAloudHighlightedSentenceEntity(
            highlight,
            new TextMarkRangeEntity(start.index, start.anchor, end.anchor),
        );
    }

    /**
     * Whether [sentence] names the element marked now, in the same section.
     * A sentence without an element never is: sent again, it brings the page
     * back to its start.
     */
    private _isElementMarkedAlready(sentence: ReadAloudHighlightedSentenceEntity): boolean {
        const current = this._sentence;
        return current !== null
            && sentence.highlight.elementId !== null
            && current.highlight.elementId === sentence.highlight.elementId
            && current.range.sectionIndex === sentence.range.sectionIndex;
    }

    /** Marks [sentence]: its text, or the text of the element it names. */
    private _mark(sentence: ReadAloudHighlightedSentenceEntity): void {
        this._textMarkService.setLayerRanges(
            TextMarkLayerEnum.ReadAloud,
            [this._findMarkedRange(sentence)],
            TextMarkStyleEnum.Negative,
        );
    }

    /** What [sentence] marks and is measured over: the element it names, else itself. */
    private _findMarkedRange(sentence: ReadAloudHighlightedSentenceEntity): TextMarkRangeEntity {
        const { highlight, range } = sentence;
        return highlight.elementId === null
            ? range
            : this._buildElementRange(highlight.elementId, range);
    }

    /**
     * Once the page moved to [sentence], where it turns a page in the
     * document then in view: length 0 and no turns when that document is not
     * of its section; null when [sentence] was replaced or cleared.
     */
    private async _answerOnArrivalAsync(
        sentence: ReadAloudHighlightedSentenceEntity,
    ): Promise<ReadAloudPageTurnsEntity | null> {
        await this._markArrival;
        // Replaced or cleared while the page moved: its measure is not wanted.
        if (!this._isCurrentSentence(sentence)) {
            return null;
        }
        const doc = this._findActiveDocumentOf(sentence);
        if (doc === null) {
            const { startCfi, endCfi } = sentence.highlight;
            return new ReadAloudPageTurnsEntity(startCfi, endCfi, 0, []);
        }
        return this._measureCurrentAsync(sentence, doc);
    }

    /**
     * Brings the page to the first character of what [sentence] marks, one
     * navigation at a time (gotcha #30).
     */
    private async _followAsync(sentence: ReadAloudHighlightedSentenceEntity): Promise<void> {
        const { highlight, range } = sentence;
        const { elementId } = highlight;
        const follower = this._readAloudPageFollower;
        try {
            await (elementId === null
                ? follower.followCfiAsync(highlight.startCfi)
                : follower.followAnchorAsync(
                    range.sectionIndex,
                    (doc: Document) => this._findElementFirstCharacter(doc, elementId, range),
                    `${range.sectionIndex}#${elementId}`,
                ));
        } catch (e: unknown) {
            // The sentence is measured in whatever page is in view instead.
            console.warn('readAloudHighlight: page follow failed', e);
        }
    }

    /**
     * The active view's document of [sentence]'s section; null when it holds
     * none of it (a pair holds two sections).
     */
    private _findActiveDocumentOf(sentence: ReadAloudHighlightedSentenceEntity): Document | null {
        return this._foliateReaderRepository.findActiveDocument(sentence.range.sectionIndex);
    }

    /** [sentence] measured in [doc]; null when it was replaced or cleared meanwhile. */
    private async _measureCurrentAsync(
        sentence: ReadAloudHighlightedSentenceEntity,
        doc: Document,
    ): Promise<ReadAloudPageTurnsEntity | null> {
        const pageTurns = await this._measureAsync(sentence, doc);
        // Replaced or cleared while the blocks were cut.
        if (!this._isCurrentSentence(sentence)) {
            return null;
        }
        return pageTurns;
    }

    private _isCurrentSentence(sentence: ReadAloudHighlightedSentenceEntity): boolean {
        return this._sentence === sentence;
    }

    /**
     * [sentence] measured in [doc], the active view's document of its
     * section: the read characters from the first not before the start of
     * what it marks to the first not before its end. A sentence lies in one
     * block; an element may run over several.
     */
    private async _measureAsync(
        sentence: ReadAloudHighlightedSentenceEntity,
        doc: Document,
    ): Promise<ReadAloudPageTurnsEntity> {
        const { highlight } = sentence;
        const range = this._findMarkedRange(sentence);
        const blocks = await this._bookTextDocumentRepository.listBlocksAsync(
            doc,
            this._foliateReaderRepository.view.book,
            range.sectionIndex,
        );
        const startLocator = new ReadAloudTextPointLocator(range.resolveStartInDocument(doc));
        const endLocator = new ReadAloudTextPointLocator(range.resolveEndInDocument(doc));
        const lastBlockIndex = endLocator.findLastBlockStartingBefore(blocks);
        const characters: BookTextPositionEntity[] = [];
        // Blocks follow one another in document order, so only those from the
        // last one starting before the start to the last one starting before
        // the end hold any; a start past a block's read text counts from the
        // next one's first character.
        for (let index = Math.max(startLocator.findLastBlockStartingBefore(blocks), 0);
            index <= lastBlockIndex;
            index += 1) {
            const { positions } = this._blockReader.readBlock(blocks[index]);
            const from = startLocator.countBefore(positions.length, (at) => positions[at]);
            const to = endLocator.countBefore(positions.length, (at) => positions[at]);
            for (let at = from; at < to; at += 1) {
                characters.push(positions[at]);
            }
        }
        return new ReadAloudPageTurnsEntity(
            highlight.startCfi,
            highlight.endCfi,
            characters.length,
            this._findPageTurns(range.sectionIndex, characters),
        );
    }

    /**
     * Where the read [characters] of section [sectionIndex] go on to a later
     * page: one turn for each that sits on a later page than the boxed
     * character read before it, at its place among [characters]. Characters
     * with no box (collapsed whitespace) are passed over.
     */
    private _findPageTurns(
        sectionIndex: number,
        characters: BookTextPositionEntity[],
    ): ReadAloudPageTurnEntity[] {
        const turns: ReadAloudPageTurnEntity[] = [];
        let previousPage: number | null = null;
        characters.forEach((_, at) => {
            // Within the positions, so always a range.
            const character = this._blockReader.buildRangeBetween(characters, at, at + 1)!;
            const box = character.getBoundingClientRect();
            if (box.width === 0 && box.height === 0) {
                return;
            }
            const page = this._foliateReaderRepository.findPageIndexOfRect(box);
            if (previousPage !== null && page > previousPage) {
                character.collapse(true);
                const { view } = this._foliateReaderRepository;
                const pageStartCfi = view.getCFI(sectionIndex, character);
                turns.push(new ReadAloudPageTurnEntity(at, pageStartCfi));
            }
            previousPage = page;
        });
        return turns;
    }

    followCfiAsync(cfi: string): Promise<void> {
        return this._readAloudPageFollower.followCfiAsync(cfi);
    }

    stopFollowing(): void {
        this._readAloudPageFollower.stopFollowing();
    }

    /**
     * Read-aloud ended: Dart asks for this when it stops, never when it
     * pauses. The clear before each new highlight is no end, so it is not
     * this.
     */
    clearHighlight(): void {
        this._clear();
        this._foliateReaderRepository.releaseVoiceSections();
    }

    private _clear(): void {
        this._sentence = null;
        this._textMarkService.clearLayer(TextMarkLayerEnum.ReadAloud);
    }

    /**
     * The element [elementId] in [sentence]'s section, from the place before it
     * to the place after it. Dart names only an element `readAloudElementRanges`
     * found in that section, so a document of it without one is the blank page
     * put in for a refused section (gotcha #33), where the sentence stands in
     * for it.
     */
    private _buildElementRange(
        elementId: string,
        sentence: TextMarkRangeEntity,
    ): TextMarkRangeEntity {
        return new TextMarkRangeEntity(
            sentence.sectionIndex,
            (doc: Document) => {
                const element = doc.getElementById(elementId);
                if (element === null) {
                    return sentence.resolveStartInDocument(doc);
                }
                const start = doc.createRange();
                start.setStartBefore(element);
                return start;
            },
            (doc: Document) => {
                const element = doc.getElementById(elementId);
                if (element === null) {
                    return sentence.resolveEndInDocument(doc);
                }
                const end = doc.createRange();
                end.setStartAfter(element);
                return end;
            },
        );
    }

    /**
     * The element [elementId]'s first character that is not white space, as a
     * one-character range, the place a page shows the element from; the whole
     * element when it holds no such text (an image). [sentence]'s start in a
     * document without it, as for {@link _buildElementRange}.
     */
    private _findElementFirstCharacter(
        doc: Document,
        elementId: string,
        sentence: TextMarkRangeEntity,
    ): Range {
        const element = doc.getElementById(elementId);
        if (element === null) {
            return sentence.resolveStartInDocument(doc);
        }
        const character = doc.createRange();
        const walker = doc.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
            const text = node as Text;
            const at = text.data.search(/\S/);
            if (at >= 0) {
                character.setStart(text, at);
                character.setEnd(text, at + 1);
                return character;
            }
        }
        character.selectNode(element);
        return character;
    }
}
