import type { PageNavigationSwipeRepository } from '../../domain/repositories/PageNavigationSwipeRepository';

/**
 * Blocks swipes with a capture-phase `touchmove` listener, which stops the
 * event before the paginator's own handlers see it.
 */
export class PageNavigationSwipeRepositoryImpl implements PageNavigationSwipeRepository {
    blockSwipes(doc: Document, isBlocking: () => boolean): void {
        doc.addEventListener('touchmove', (event: TouchEvent) => {
            if (isBlocking()) {
                event.stopImmediatePropagation();
            }
        }, { capture: true, passive: false });
    }
}
