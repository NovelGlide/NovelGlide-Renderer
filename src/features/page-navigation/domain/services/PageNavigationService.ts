import { FoliatePageMoveKindEnum } from '../../../../core/foliate/domain/entities/FoliatePageMoveKindEnum';
import type { FoliateLinkJumpListener } from '../../../../core/foliate/domain/repositories/FoliateLinkJumpListener';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { PageNavigationHostListener } from '../repositories/PageNavigationHostListener';
import type { PageNavigationHostRepository } from '../repositories/PageNavigationHostRepository';

/**
 * Turns the page and jumps for Flutter: the `prevPage`, `nextPage`, `goto`
 * and `setGestureEnabled` routes. It owns the messages `navigationFailed`,
 * `linkJumpStarted` and `jumpEnded`: Flutter doesn't ask for a link's jump, so
 * only the page can tell it that the page in view is about to go. Every jump,
 * a link's or a `goto`, is answered with one `jumpEnded`.
 */
export class PageNavigationService implements FoliateLinkJumpListener, PageNavigationHostListener {
    constructor(
        private readonly _pageNavigationHostRepository: PageNavigationHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
    ) {
        this._pageNavigationHostRepository.listenPageNavigation(this);
    }

    async onPrevPageAsync(): Promise<void> {
        await this._foliateReaderRepository.turnPageBackwardAsync();
    }

    async onNextPageAsync(): Promise<void> {
        await this._foliateReaderRepository.turnPageForwardAsync();
    }

    onGestureEnabled(isEnabled: boolean): void {
        this.setGestureEnabled(isEnabled);
    }

    /** Enable or disable swipe gesture for page flipping. */
    setGestureEnabled(isEnabled: boolean): void {
        this._foliateReaderRepository.setSwipeEnabled(isEnabled);
    }

    /** Tells Flutter that the place it asked for could not be reached. */
    tellNavigationFailed(): void {
        this._pageNavigationHostRepository.sendNavigationFailed();
    }

    onLinkJumpStarted(): void {
        this._pageNavigationHostRepository.sendLinkJumpStarted();
    }

    onLinkJumpEnded(): void {
        this._pageNavigationHostRepository.sendJumpEnded();
    }

    /**
     * The 'goto' route handler for a runtime navigation (a TOC jump, a
     * search result). Wraps the bridge's goto to signal navigationFailed when the
     * target cannot be resolved, so the Dart side can show a transient notice
     * while keeping the current page. Kept separate from the bridge's goto so the
     * initial-load path (`BookOpenService`) does not emit a spurious navigationFailed
     * on its start-of-book fallback.
     */
    async onGotoAsync(destination: string): Promise<void> {
        try {
            const hasReached = await this._foliateReaderRepository
                .gotoAsync(destination, FoliatePageMoveKindEnum.Jump);
            if (!hasReached) {
                this.tellNavigationFailed();
            }
        } finally {
            this._pageNavigationHostRepository.sendJumpEnded();
        }
    }
}
