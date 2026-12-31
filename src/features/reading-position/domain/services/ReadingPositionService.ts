import { ReadingPositionStateEntity } from '../entities/ReadingPositionStateEntity';
import type { ReadingPositionHostRepository } from '../repositories/ReadingPositionHostRepository';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { FoliatePositionEntity } from '../../../../core/foliate/domain/entities/FoliatePositionEntity';
import type { FoliateNavigationLandedListener } from '../../../../core/foliate/domain/repositories/FoliateNavigationLandedListener';
import type { FoliatePositionListener } from '../../../../core/foliate/domain/repositories/FoliatePositionListener';
import type { FoliateTocItem } from '../../../../core/foliate/types/FoliateBook';
import type { FoliateViewportSizeEntity } from '../../../../core/foliate/domain/entities/FoliateViewportSizeEntity';
import type { FoliateWritingModeListener } from '../../../../core/foliate/domain/repositories/FoliateWritingModeListener';

/**
 * Tells Flutter where the reader is and when it has moved: `setState`,
 * `setWritingMode`, `navigationLanded` and `layoutSettled`. It registers no
 * route; the bridge tells it of the writing mode, the position and the
 * end of a navigation, and the layout-settled runner asks it for `layoutSettled`.
 */
export class ReadingPositionService implements
    FoliateWritingModeListener, FoliatePositionListener, FoliateNavigationLandedListener {
    constructor(
        private readonly _readingPositionHostRepository: ReadingPositionHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
    ) {}

    onWritingModeChanged(isVerticalRl: boolean): void {
        this._readingPositionHostRepository.sendWritingMode(isVerticalRl);
    }

    onPositionChanged(position: FoliatePositionEntity): void {
        const { detail } = position;
        const { tocItem } = detail;
        const breadcrumb: string | null = tocItem
            ? this._findBreadcrumb(this._foliateReaderRepository.view.book.toc ?? [], tocItem.href)
            : '';

        this._readingPositionHostRepository.sendState(new ReadingPositionStateEntity(
            detail.cfi,
            breadcrumb,
            // The TOC entry's file name — the form Dart names chapters by. A
            // TOC entry that links nowhere carries a null href.
            typeof tocItem?.href === 'string'
                ? this._foliateReaderRepository.readTocFileName(tocItem.href)
                : '',
            position.chapterCurrentPage,
            position.chapterTotalPage,
            position.isAtStart,
            position.isAtEnd,
            this._foliateReaderRepository.getActualColumnCount(),
            this._foliateReaderRepository.canRenderSpread,
            detail.fraction,
            position.pageCfis,
            this._foliateReaderRepository.isFixedLayout,
            this._foliateReaderRepository.isRightToLeft,
        ));
    }

    /**
     * The titles from the top of the table of contents down to the entry
     * whose href is [href], joined with ` > `; `null` when none has it. The
     * default [trail] (each level's latest title, by level, in level order)
     * and [level] are the search's own state, shared by every level it
     * recurses into: a level deeper than the match keeps the title it last
     * held, as the search has always answered.
     */
    private _findBreadcrumb(
        chapterList: Array<FoliateTocItem>,
        href: string | null,
        trail: string[] = Array.of<string>(),
        level: number = 0,
    ): string | null {
        for (const chapter of chapterList) {
            trail[level] = chapter.label.trim();
            if (chapter.href === href) {
                return trail.join(' > ');
            }
            const result = chapter.subitems
                ? this._findBreadcrumb(chapter.subitems, href, trail, level + 1)
                : null;
            if (result) {
                return result;
            }
        }
        return null;
    }

    /**
     * Tells the host a navigation is over. Once the WebView says the page is
     * drawn, the host uses it to (a) take the target picture for a page-turn
     * overlay and (b) release the overlay clear that waits for this signal after a
     * cancelled drag.
     */
    onNavigationLanded(cfi: string): void {
        console.log('[NavigationLanded] sending, cfi:', cfi);
        this._readingPositionHostRepository.sendNavigationLanded(cfi);
    }

    /**
     * Tells Flutter a re-layout for a window of [viewportSize] settled.
     * Deliberately NOT `navigationLanded`: that route means "a navigation is
     * over" and its consumers must not clobber a fresher cached frame, whereas
     * after a re-layout the cached frame is stale by definition and must be
     * replaced. Two meanings, two routes — a shared route with a discriminator
     * would push that fork into every consumer.
     */
    tellLayoutSettled(viewportSize: FoliateViewportSizeEntity): void {
        console.log('[LayoutSettled] sending');
        this._readingPositionHostRepository.sendLayoutSettled(viewportSize);
    }
}
