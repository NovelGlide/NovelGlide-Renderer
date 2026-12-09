import type { ReadAloudHighlightEntity } from '../../domain/entities/ReadAloudHighlightEntity';
import { ReadAloudPageTurnEntity } from '../../domain/entities/ReadAloudPageTurnEntity';
import { ReadAloudPageTurnsEntity } from '../../domain/entities/ReadAloudPageTurnsEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { ReadAloudHighlightedSentenceEntity } from '../../domain/entities/ReadAloudHighlightedSentenceEntity';
import { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import { ReadAloudTextPointDataSource } from '../data_sources/ReadAloudTextPointDataSource';
import { TextMarkRangeEntity } from '../../../text-mark/domain/entities/TextMarkRangeEntity';
import { ReadAloudPageFollowDataSource } from '../data_sources/ReadAloudPageFollowDataSource';
import type { ReadAloudHighlightRepository } from '../../domain/repositories/ReadAloudHighlightRepository';
import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
import type { BookTextPositionEntity } from '../../../../core/book-text/domain/entities/BookTextPositionEntity';

/** What the container hands a `ReadAloudHighlightRepositoryImpl`. */
export interface ReadAloudHighlightRepositoryImplDependencies {
    readonly foliateReaderRepository: FoliateReaderRepository;
    readonly bookTextDocumentRepository: BookTextDocumentRepository;
}

/**
 * The page side of what a read-aloud voice reads: the sentence a highlight
 * names, resolved in the book; the range its mark covers (the element the
 * recorded voice reads, when it names one); the page brought to its first
 * character; and where it goes on to a later page, measured over the read
 * characters of the laid-out section. It keeps no state:
 * `ReadAloudService` decides what is marked and when.
 */
export class ReadAloudHighlightRepositoryImpl implements ReadAloudHighlightRepository {

    private readonly _foliateReaderRepository: FoliateReaderRepository;
    private readonly _readAloudPageFollower: ReadAloudPageFollowDataSource;
    private readonly _bookTextDocumentRepository: BookTextDocumentRepository;
    private readonly _blockReader = new BookTextBlockDataSource();

    constructor({
        foliateReaderRepository,
        bookTextDocumentRepository,
    }: ReadAloudHighlightRepositoryImplDependencies) {
        this._foliateReaderRepository = foliateReaderRepository;
        this._readAloudPageFollower = new ReadAloudPageFollowDataSource(foliateReaderRepository);
        this._bookTextDocumentRepository = bookTextDocumentRepository;
    }

    resolveSentence(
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

    findMarkedRange(sentence: ReadAloudHighlightedSentenceEntity): TextMarkRangeEntity {
        const { highlight, range } = sentence;
        return highlight.elementId === null
            ? range
            : this._buildElementRange(highlight.elementId, range);
    }

    async followSentenceAsync(sentence: ReadAloudHighlightedSentenceEntity): Promise<void> {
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
        const startLocator = new ReadAloudTextPointDataSource(range.resolveStartInDocument(doc));
        const endLocator = new ReadAloudTextPointDataSource(range.resolveEndInDocument(doc));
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
