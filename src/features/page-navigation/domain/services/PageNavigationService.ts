import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';

/** What the container hands a `PageNavigationService`. */
export interface PageNavigationServiceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
}

/**
 * Turns the page and jumps for Flutter: the `prevPage`, `nextPage`, `goto`
 * and `setGestureEnabled` routes. It owns whether a swipe may turn the page
 * and the one message `navigationFailed`.
 */
export class PageNavigationService {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;
    private readonly _foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;

    private _isGestureEnabled: boolean = true;

    constructor({ flutterChannelDataSource, foliateReaderRepositoryImpl }: PageNavigationServiceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
        this._foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;

        this._flutterChannelDataSource.register('prevPage', this._foliateReaderRepositoryImpl.turnPageLeftAsync.bind(this._foliateReaderRepositoryImpl));
        this._flutterChannelDataSource.register('nextPage', this._foliateReaderRepositoryImpl.turnPageRightAsync.bind(this._foliateReaderRepositoryImpl));
        this._flutterChannelDataSource.register('goto', this._gotoAsync.bind(this));
        this._flutterChannelDataSource.register('setGestureEnabled', this.setGestureEnabled.bind(this));
    }

    /** Enable or disable swipe gesture for page flipping. */
    setGestureEnabled(isEnabled: boolean): void {
        this._isGestureEnabled = isEnabled;
    }

    /**
     * Blocks the paginator's swipe handling in [doc] while gestures are
     * disabled. A capture-phase `touchmove` listener stops the event before
     * the paginator sees it.
     */
    attachSwipeBlocker(doc: Document): void {
        doc.addEventListener('touchmove', this._onBlockSwipe.bind(this), { capture: true, passive: false });
    }

    /** Tells Flutter that the place it asked for could not be reached. */
    tellNavigationFailed(): void {
        this._flutterChannelDataSource.send('navigationFailed');
    }

    private _onBlockSwipe(e: TouchEvent): void {
        if (!this._isGestureEnabled) {
            e.stopImmediatePropagation();
        }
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
        if (!(await this._foliateReaderRepositoryImpl.gotoAsync(destination))) {
            this.tellNavigationFailed();
        }
    }
}
