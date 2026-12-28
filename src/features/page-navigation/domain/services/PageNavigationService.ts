import { FoliatePageMoveKindEnum } from '../../../../core/foliate/domain/entities/FoliatePageMoveKindEnum';
import type { FoliateLinkJumpListener } from '../../../../core/foliate/domain/repositories/FoliateLinkJumpListener';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { TextStyleService } from '../../../text-style/domain/services/TextStyleService';
import type { PageNavigationHostListener } from '../repositories/PageNavigationHostListener';
import type { PageNavigationHostRepository } from '../repositories/PageNavigationHostRepository';

/**
 * Turns the page and jumps for Flutter: the `prevPage`, `nextPage` and
 * `goto` routes. It owns the messages `navigationFailed`,
 * `linkJumpStarted` and `jumpEnded`: Flutter doesn't ask for a link's jump, so
 * only the page can tell it that the page in view is about to go. Every jump,
 * a link's or a `goto`, is answered with one `jumpEnded`.
 */
export class PageNavigationService implements FoliateLinkJumpListener, PageNavigationHostListener {
    constructor(
        private readonly _pageNavigationHostRepository: PageNavigationHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _textStyleService: TextStyleService,
    ) {
        this._pageNavigationHostRepository.listenPageNavigation(this);
    }

    async onPrevPageAsync(): Promise<void> {
        this._textStyleService.updateOutdatedDocuments();
        await this._foliateReaderRepository.turnPageBackwardAsync();
    }

    async onNextPageAsync(): Promise<void> {
        this._textStyleService.updateOutdatedDocuments();
        await this._foliateReaderRepository.turnPageForwardAsync();
    }

    /** Enable or disable swipe gesture for page flipping. */
    setGestureEnabled(isEnabled: boolean): void {
        this._foliateReaderRepository.setSwipeEnabled(isEnabled);
    }

    /** Tells Flutter that the place it asked for could not be reached. */
    sendNavigationFailed(): void {
        this._pageNavigationHostRepository.sendNavigationFailed();
    }

    onLinkJumpStarted(): void {
        this._pageNavigationHostRepository.sendLinkJumpStarted();
    }

    onLinkJumpEnded(hasReached: boolean): void {
        if (!hasReached) {
            this.sendNavigationFailed();
        }
        this._pageNavigationHostRepository.sendJumpEnded();
    }

    /**
     * The 'goto' route handler for a runtime navigation (a TOC jump, a
     * search result). Wraps the bridge's goto to signal navigationFailed when the
     * target cannot be reached, so the Dart side can tell the reader while the
     * page stays. Kept separate from the bridge's goto because the
     * initial-load path (`BookOpenService`) sends its navigationFailed only
     * after loadDone.
     */
    async onGotoAsync(destination: string): Promise<void> {
        try {
            const hasReached = await this._foliateReaderRepository
                .gotoAsync(destination, FoliatePageMoveKindEnum.Jump);
            if (!hasReached) {
                this.sendNavigationFailed();
            }
        } finally {
            this._pageNavigationHostRepository.sendJumpEnded();
        }
    }
}
