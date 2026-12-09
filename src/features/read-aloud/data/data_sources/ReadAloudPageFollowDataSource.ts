import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { FoliateGoToTargetEntity } from '../../../../core/foliate/domain/entities/FoliateGoToTargetEntity';
import { FoliateVoiceMoveEntity } from '../../../../core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FoliateVoicePageMoveError } from '../../../../core/foliate/domain/exceptions/FoliateVoicePageMoveError';
import { ReadAloudFollowTargetEntity } from '../../domain/entities/ReadAloudFollowTargetEntity';
import { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';

/**
 * Brings the page to what read-aloud reads: the first character of a CFI or of
 * an anchor, navigating only when it is not on the page in view. It is the one
 * voice the reader's page moves are made for, so a burst of follows lands one
 * navigation.
 */
export class ReadAloudPageFollowDataSource {
    private readonly _foliateReaderRepository: FoliateReaderRepository;

    private readonly _blockReader = new BookTextBlockDataSource();

    constructor(foliateReaderRepository: FoliateReaderRepository) {
        this._foliateReaderRepository = foliateReaderRepository;
    }

    /** Drops the page move still waiting, so a fresh book never carries the prior one's. */
    stopFollowing(): void {
        this._foliateReaderRepository.stopFollowingVoice(this);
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
        return this.followAnchorAsync(index, anchor, `${index}@${cfi}`);
    }

    /**
     * Shows the first character [anchor] finds in section [index], as
     * {@link followCfiAsync} shows a CFI's; [key] names the place, so a
     * burst of follows to it lands one navigation (gotcha #30).
     */
    followAnchorAsync(index: number, anchor: (doc: Document) => Range, key: string): Promise<void> {
        // Text with no place on any page (moved out of the layout, clipped to
        // nothing) is read but leaves the page where it is: turning to its
        // box lands on a page with no text.
        if (this._isAnchorPlacedOffEveryPage(index, anchor)) {
            return Promise.resolve();
        }
        if (this._foliateReaderRepository.isViewSettled && this._isAnchorInView(index, anchor)) {
            return Promise.resolve();
        }
        return this._followToAsync(index, new ReadAloudFollowTargetEntity(key, anchor));
    }

    /**
     * Moves the reader to [target] in section [index].
     * A burst of follows lands one navigation rather than a visible jump
     * through every destination it passed: a later one takes over from one
     * still waiting (gotcha 30). Resolves once it has landed, been taken over,
     * or failed.
     */
    private async _followToAsync(
        index: number,
        target: ReadAloudFollowTargetEntity,
    ): Promise<void> {
        try {
            await this._foliateReaderRepository.followVoiceAsync(new FoliateVoiceMoveEntity(
                this,
                target.key,
                new FoliateGoToTargetEntity(index, target.anchor),
                0,
                false,
                () => undefined,
            ));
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
     * section [index], judged in a document of it laid out in viewport or a
     * slot. False when none is: one whose frame left the page (foliate
     * replaced the view) has no layout to judge by.
     */
    private _isAnchorPlacedOffEveryPage(index: number, anchor: (doc: Document) => Range): boolean {
        const laidOut = this._foliateReaderRepository.getAllLoadedContents()
            .find((content) => content.index === index && content.doc.defaultView !== null);
        return laidOut !== undefined
            && this._blockReader.isPlacedOffEveryPage(
                this._findFirstCharacter(anchor(laidOut.doc)),
            );
    }
}
