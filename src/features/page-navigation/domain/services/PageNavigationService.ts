import type { PageNavigationSwipeRepository } from '../repositories/PageNavigationSwipeRepository';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { PageNavigationHostRepository } from '../repositories/PageNavigationHostRepository';

/** What the container hands a `PageNavigationService`. */
export interface PageNavigationServiceDependencies {
    readonly pageNavigationSwipeRepository: PageNavigationSwipeRepository;
    readonly pageNavigationHostRepository: PageNavigationHostRepository;
    readonly foliateReaderRepository: FoliateReaderRepository;
}

/**
 * Turns the page and jumps for Flutter: the `prevPage`, `nextPage`, `goto`
 * and `setGestureEnabled` routes. It owns whether a swipe may turn the page
 * and the one message `navigationFailed`.
 */
export class PageNavigationService {
    private readonly _pageNavigationSwipeRepository: PageNavigationSwipeRepository;
    private readonly _pageNavigationHostRepository: PageNavigationHostRepository;
    private readonly _foliateReaderRepository: FoliateReaderRepository;

    private _isGestureEnabled: boolean = true;

    constructor({
        pageNavigationSwipeRepository,
        pageNavigationHostRepository,
        foliateReaderRepository,
    }: PageNavigationServiceDependencies) {
        this._pageNavigationSwipeRepository = pageNavigationSwipeRepository;
        this._pageNavigationHostRepository = pageNavigationHostRepository;
        this._foliateReaderRepository = foliateReaderRepository;

        pageNavigationHostRepository.listenPrevPage(
            foliateReaderRepository.turnPageLeftAsync.bind(foliateReaderRepository),
        );
        pageNavigationHostRepository.listenNextPage(
            foliateReaderRepository.turnPageRightAsync.bind(foliateReaderRepository),
        );
        pageNavigationHostRepository.listenGoto(this._gotoAsync.bind(this));
        pageNavigationHostRepository.listenGestureEnabled(this.setGestureEnabled.bind(this));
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
        this._pageNavigationSwipeRepository.blockSwipes(doc, () => !this._isGestureEnabled);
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
