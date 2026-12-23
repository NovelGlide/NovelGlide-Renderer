import type { PageNavigationSwipeRepository } from '../repositories/PageNavigationSwipeRepository';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { PageNavigationHostRepository } from '../repositories/PageNavigationHostRepository';

/**
 * Turns the page and jumps for Flutter: the `prevPage`, `nextPage`, `goto`
 * and `setGestureEnabled` routes. It owns whether a swipe may turn the page
 * and the one message `navigationFailed`.
 */
export class PageNavigationService {
    private _isGestureEnabled: boolean = true;

    constructor(
        private readonly _pageNavigationSwipeRepository: PageNavigationSwipeRepository,
        private readonly _pageNavigationHostRepository: PageNavigationHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
    ) {
        this._pageNavigationHostRepository.listenPrevPage(
            this._foliateReaderRepository.turnPageLeftAsync.bind(this._foliateReaderRepository),
        );
        this._pageNavigationHostRepository.listenNextPage(
            this._foliateReaderRepository.turnPageRightAsync.bind(this._foliateReaderRepository),
        );
        this._pageNavigationHostRepository.listenGoto(this._gotoAsync.bind(this));
        this._pageNavigationHostRepository.listenGestureEnabled(this.setGestureEnabled.bind(this));
        this._pageNavigationSwipeRepository.blockPageSwipes(() => this._isSwipeBlocked);
    }

    /** Enable or disable swipe gesture for page flipping. */
    setGestureEnabled(isEnabled: boolean): void {
        this._isGestureEnabled = isEnabled;
    }

    /**
     * Blocks the paginator's swipe handling in [doc] while gestures are
     * disabled.
     */
    attachSwipeBlocker(doc: Document): void {
        this._pageNavigationSwipeRepository.blockSwipes(doc, () => this._isSwipeBlocked);
    }

    private get _isSwipeBlocked(): boolean {
        return !this._isGestureEnabled;
    }

    /** Tells Flutter that the place it asked for could not be reached. */
    tellNavigationFailed(): void {
        this._pageNavigationHostRepository.sendNavigationFailed();
    }

    /**
     * The 'goto' route handler for a runtime navigation (a tapped in-text
     * link, a TOC jump). Wraps the bridge's goto to signal navigationFailed when the
     * target cannot be resolved, so the Dart side can show a transient notice
     * while keeping the current page. Kept separate from the bridge's goto so the
     * initial-load path (`BookOpenService`) does not emit a spurious navigationFailed
     * on its start-of-book fallback.
     */
    private async _gotoAsync(destination: string): Promise<void> {
        if (!(await this._foliateReaderRepository.gotoAsync(destination))) {
            this.tellNavigationFailed();
        }
    }
}
