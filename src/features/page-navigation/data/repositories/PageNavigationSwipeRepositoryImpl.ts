import type { PageNavigationSwipeRepository } from '../../domain/repositories/PageNavigationSwipeRepository';

/**
 * Blocks swipes with capture-phase `touchmove` and `touchend` listeners,
 * which stop the event before the paginator's own handlers see it. The
 * paginator scrolls the page on the one and snaps to a page on the other,
 * by the speed it measured.
 */
export class PageNavigationSwipeRepositoryImpl implements PageNavigationSwipeRepository {
    /** [_container] is the page's `#app`, which holds every view. */
    constructor(private readonly _container: HTMLElement) {}

    blockSwipes(doc: Document, isBlocking: () => boolean): void {
        this._addBlocker(doc, isBlocking);
    }

    blockPageSwipes(isBlocking: () => boolean): void {
        this._addBlocker(this._container, isBlocking);
    }

    private _addBlocker(target: Document | HTMLElement, isBlocking: () => boolean): void {
        function onTouch(event: Event): void {
            if (isBlocking()) {
                event.stopImmediatePropagation();
            }
        }
        target.addEventListener('touchmove', onTouch, { capture: true, passive: false });
        target.addEventListener('touchend', onTouch, { capture: true });
    }
}
