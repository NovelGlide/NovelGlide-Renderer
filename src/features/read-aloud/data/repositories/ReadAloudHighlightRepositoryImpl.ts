import type { ReadAloudHighlightEntity } from '../../domain/entities/ReadAloudHighlightEntity';
import { ReadAloudMarkedPagesEntity } from '../../domain/entities/ReadAloudMarkedPagesEntity';
import { ReadAloudPageTurnEntity } from '../../domain/entities/ReadAloudPageTurnEntity';
import { ReadAloudPageTurnsEntity } from '../../domain/entities/ReadAloudPageTurnsEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { FoliateGoToTargetEntity } from '../../../../core/foliate/domain/entities/FoliateGoToTargetEntity';
import { FoliateVoiceMoveEntity } from '../../../../core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FoliateVoicePageMoveError } from '../../../../core/foliate/domain/exceptions/FoliateVoicePageMoveError';
import { ReadAloudHighlightedSentenceEntity } from '../../domain/entities/ReadAloudHighlightedSentenceEntity';
import type { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import type { ReadAloudSectionTextDataSource } from '../data_sources/ReadAloudSectionTextDataSource';
import { TextMarkRangeEntity } from '../../../text-mark/domain/entities/TextMarkRangeEntity';
import type { ReadAloudHighlightRepository } from '../../domain/repositories/ReadAloudHighlightRepository';
import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
import type { BookTextPositionEntity } from '../../../../core/book-text/domain/entities/BookTextPositionEntity';

/**
 * The page side of what a read-aloud voice reads: the sentence a highlight
 * names, resolved in the book; the range its mark covers (the element the
 * recorded voice reads, when it names one) and the pages that is on; the
 * page brought to where the voice is in it; and where it goes on to a later
 * page, measured over the read characters of the laid-out section. It keeps
 * no state: `ReadAloudService` decides what is marked and when.
 *
 * It brings the page to what the voice reads: the first character of a CFI
 * or of an anchor, navigating only when it is not on the page in view. It is
 * the one voice the reader's page moves are made for, so a burst of follows
 * lands one navigation.
 */
export class ReadAloudHighlightRepositoryImpl implements ReadAloudHighlightRepository {
    constructor(
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _bookTextDocumentRepository: BookTextDocumentRepository,
        private readonly _bookTextBlockDataSource: BookTextBlockDataSource,
        private readonly _readAloudSectionTextDataSource: ReadAloudSectionTextDataSource,
    ) {}

    resolveSentence(
        highlight: ReadAloudHighlightEntity,
    ): ReadAloudHighlightedSentenceEntity | null {
        const { view } = this._foliateReaderRepository;
        const { start, end } = this._foliateReaderRepository
            .resolveCfiRange(view, highlight.startCfi, highlight.endCfi);
        // One that can't be resolved stays cleared, and Dart gets no answer for it.
        if (start === null || end === null) {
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

    findMarkedRange(sentence: ReadAloudHighlightedSentenceEntity): TextMarkRangeEntity {
        const { highlight, range } = sentence;
        return highlight.elementId === null
            ? range
            : this._buildElementRange(highlight.elementId, range);
    }

    findMarkedPages(
        sentence: ReadAloudHighlightedSentenceEntity,
    ): ReadAloudMarkedPagesEntity | null {
        const { sectionIndex } = sentence.range;
        const doc = this._findLaidOutDocument(sectionIndex);
        if (doc === null) {
            return null;
        }
        const markedRange = this.findMarkedRange(sentence);
        const range = markedRange.resolveStartInDocument(doc);
        const end = markedRange.resolveEndInDocument(doc);
        range.setEnd(end.startContainer, end.startOffset);
        const pages = this._foliateReaderRepository.listPagesOfRange(range);
        return pages === null
            ? null
            : new ReadAloudMarkedPagesEntity(
                this._foliateReaderRepository.view.getCFI(sectionIndex),
                pages,
            );
    }

    async followSentenceAsync(
        sentence: ReadAloudHighlightedSentenceEntity,
        voiceCfi: string | null,
    ): Promise<void> {
        const { highlight, range } = sentence;
        const { elementId } = highlight;
        try {
            await (voiceCfi !== null || elementId === null
                ? this.followCfiAsync(voiceCfi ?? highlight.startCfi)
                : this._followAnchorAsync(
                    range.sectionIndex,
                    (doc: Document) => this._findElementFirstCharacter(doc, elementId, range),
                ));
        } catch (e: unknown) {
            // The sentence is measured in whatever page is in view instead.
            console.warn('readAloudHighlight: page follow failed', e);
        }
    }

    async measurePageTurnsAsync(
        sentence: ReadAloudHighlightedSentenceEntity,
    ): Promise<ReadAloudPageTurnsEntity | null> {
        // A pair holds two sections: the active view may hold none of this one.
        const doc = this._foliateReaderRepository.findActiveDocument(sentence.range.sectionIndex);
        return doc === null ? null : this._measureAsync(sentence, doc);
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
        const range = this.findMarkedRange(sentence);
        const blocks = await this._bookTextDocumentRepository.listBlocksAsync(
            doc,
            this._foliateReaderRepository.view.book,
            range.sectionIndex,
        );
        const characters = this._readAloudSectionTextDataSource.listCharactersBetween(
            blocks,
            range.resolveStartInDocument(doc),
            range.resolveEndInDocument(doc),
        );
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
            const character = this._bookTextBlockDataSource
                .buildRangeBetween(characters, at, at + 1)!;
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

    /**
     * Shows [cfi]'s first character, navigating only when it is not on the
     * page in view or a page move has not landed yet, through the
     * one-navigation-at-a-time path (gotcha #30).
     * Resolves once it is on screen; a failed page move is logged and resolved,
     * and only a programming error rejects. Throws at once when the CFI cannot
     * be resolved.
     */
    followCfiAsync(cfi: string): Promise<void> {
        const { index, anchor } = this._foliateReaderRepository.view.resolveCFI(cfi);
        return this._followAnchorAsync(index, anchor);
    }

    stopFollowing(): void {
        this._foliateReaderRepository.stopFollowingVoice(this);
    }

    /**
     * Shows the first character [anchor] finds in section [index], as
     * {@link followCfiAsync} shows a CFI's.
     */
    private _followAnchorAsync(
        index: number,
        anchor: (doc: Document) => Range,
    ): Promise<void> {
        // Text with no place on any page (moved out of the layout, clipped to
        // nothing) is read but leaves the page where it is: turning to its
        // box lands on a page with no text.
        if (this._isAnchorPlacedOffEveryPage(index, anchor)) {
            return Promise.resolve();
        }
        if (this._foliateReaderRepository.isViewSettled && this._isAnchorInView(index, anchor)) {
            return Promise.resolve();
        }
        return this._followToAsync(new FoliateGoToTargetEntity(index, anchor));
    }

    /**
     * Moves the reader to [target].
     * A burst of follows lands one navigation rather than a visible jump
     * through every destination it passed: a later one takes over from one
     * still waiting (gotcha 30). Resolves once it has landed, been taken over,
     * or failed.
     */
    private async _followToAsync(target: FoliateGoToTargetEntity): Promise<void> {
        try {
            await this._foliateReaderRepository
                .followVoiceAsync(new FoliateVoiceMoveEntity(this, target));
        } catch (e: unknown) {
            if (!(e instanceof FoliateVoicePageMoveError)) {
                throw e;
            }
            console.warn('[Narration] follow goTo failed', e.cause);
        }
    }

    /**
     * [range] narrowed to its first character when it starts inside a text
     * node's characters; as it is otherwise. A section document's node is not
     * an `instanceof` the top window's `Text` (gotcha #18).
     */
    private _findFirstCharacter(range: Range): Range {
        const { startContainer, startOffset } = range;
        if (startContainer.nodeType === Node.TEXT_NODE
            && startOffset < (startContainer as Text).data.length) {
            range.setEnd(startContainer, startOffset + 1);
        }
        return range;
    }

    /** Whether the first character at [anchor] is on the page in view. */
    private _isAnchorInView(index: number, anchor: (doc: Document) => Range): boolean {
        const doc = this._foliateReaderRepository.findActiveDocument(index);
        if (doc === null) {
            return false;
        }
        const character = this._findFirstCharacter(anchor(doc));
        return this._foliateReaderRepository.isRectOnCurrentPage(character.getBoundingClientRect());
    }

    /**
     * Whether the first character at [anchor] has no place on any page of
     * section [index]. False when no document of it is laid out to judge by.
     */
    private _isAnchorPlacedOffEveryPage(index: number, anchor: (doc: Document) => Range): boolean {
        const doc = this._findLaidOutDocument(index);
        return doc !== null
            && this._bookTextBlockDataSource.isPlacedOffEveryPage(
                this._findFirstCharacter(anchor(doc)),
            );
    }

    /**
     * A document of section [index] laid out in viewport or a slot; null when
     * none is. One whose frame left the page (foliate replaced the view) has
     * no layout.
     */
    private _findLaidOutDocument(index: number): Document | null {
        return this._foliateReaderRepository.getAllLoadedContents()
            .find((content) => content.index === index && content.doc.defaultView !== null)
            ?.doc ?? null;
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
