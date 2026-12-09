import { Overlayer, OverlayerDrawFn } from '@foliate/overlayer.js';
import {
    SearchExcerpt, SearchResult, View,
} from '@foliate/view.js';

import { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { SearchResultDto } from '../../data/data_transfer_objects/SearchResultDto';
import { SearchResultListDto } from '../../data/data_transfer_objects/SearchResultListDto';

const SEARCH_PREFIX = 'foliate-search:';

/** What the container hands a `SearchService`. */
export interface SearchServiceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
}

export class SearchService {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;
    private readonly _foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;

    private _currentCfi: string | null = null;
    private _searchController: AbortController | null = null;
    private _pendingRetryTimer: number | null = null;

    constructor({ flutterChannelDataSource, foliateReaderRepositoryImpl }: SearchServiceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
        this._foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
        this._flutterChannelDataSource.register('searchInWholeBook', this.searchInWholeBookAsync.bind(this));
        this._flutterChannelDataSource.register('clearSearch', this.clearSearch.bind(this));
        this._flutterChannelDataSource.register('setCurrentSearchResult', this.setCurrentSearchResultAsync.bind(this));
    }

    /**
     * Search in the whole book using foliate-js's built-in search.
     * Aborts the search before it, so a stale search discards its results
     * when the user types faster than the search completes.
     *
     * Every search that is still the current one ends in exactly one message
     * to Flutter: `setSearchResultList`, or `searchFailed` when anything
     * inside the search throws (gotcha #37).
     */
    async searchInWholeBookAsync(q: string): Promise<void> {
        const { view } = this._foliateReaderRepositoryImpl;
        this._searchController?.abort();
        const controller = new AbortController();
        this._searchController = controller;
        const { signal } = controller;
        const results: SearchResultDto[] = [];

        try {
            for await (const result of view.search({ query: q })) {
                if (signal.aborted) {
                    return;
                }
                if (result === 'done') {
                    break;
                }
                for (const item of this._getSubitems(result)) {
                    results.push(new SearchResultDto(item.cfi, this._joinExcerpt(item.excerpt)));
                }
            }
        } catch (e) {
            if (signal.aborted) {
                return;
            }
            // console.error is the one channel that is reported, so a
            // failed search is counted off-device. Only that it happened gets
            // there: the Dart side reduces the message to its type name, and
            // the cause stays in the device console.
            console.error('[SearchService] whole-book search failed:', e);
            this._flutterChannelDataSource.send('searchFailed');
            return;
        }

        this._flutterChannelDataSource.send('setSearchResultList', new SearchResultListDto(results));
    }

    /** The matches a result carries; none for a progress report. */
    private _getSubitems(
        result: SearchResult,
    ): NonNullable<SearchResult['subitems']> {
        return result.subitems ?? [];
    }

    private _joinExcerpt(excerpt: SearchExcerpt | undefined): string {
        return excerpt ? `${excerpt.pre}${excerpt.match}${excerpt.post}` : '';
    }

    /**
     * Highlight the current search result distinctly from the rest.
     *
     * When navigating across chapters, the target content may not be
     * loaded yet (goto is async and runs concurrently). In that case,
     * a one-time 'relocate' listener retries after the chapter loads.
     */
    async setCurrentSearchResultAsync(cfi: string): Promise<void> {
        const { view } = this._foliateReaderRepositoryImpl;
        console.log('[SearchService] setCurrentSearchResult called, cfi:', cfi);

        // Cancel any pending retry from a previous navigation.
        this._cancelPendingRetry();

        // Revert the previous current match back to outline.
        if (this._currentCfi) {
            console.log('[SearchService] Reverting previous highlight, cfi:', this._currentCfi);
            await this._redrawSearchAnnotationAsync(
                view, this._currentCfi, Overlayer.outline,
            );
        }

        // Draw the new current match with a filled highlight.
        this._currentCfi = cfi;
        const isHighlightDrawn = await this._redrawSearchAnnotationAsync(
            view, cfi, Overlayer.highlight, { color: 'orange' },
        );

        // If the highlight failed (chapter not loaded yet), retry with
        // a short delay. The goto async operation typically completes
        // within ~100ms, after which the overlayer is ready.
        if (!isHighlightDrawn) {
            console.log('[SearchService] Highlight deferred — will retry');
            this._retryHighlight(view, cfi, 0);
        }
    }

    /**
     * Retry highlighting with exponential backoff.
     * Stops when the highlight succeeds, the CFI changes, or max retries reached.
     */
    private _retryHighlight(view: View, cfi: string, attempt: number): void {
        const maxAttempts = 10;
        const delay = Math.min(50 * (2 ** attempt), 500);

        this._pendingRetryTimer = window.setTimeout(() => {
            this._pendingRetryTimer = null;
            if (this._currentCfi !== cfi) {
                console.log('[SearchService] retry cancelled — CFI changed');
                return;
            }
            console.log('[SearchService] retry attempt', attempt + 1);
            const isHighlightDrawn = this._redrawSearchAnnotationSync(
                view, cfi, Overlayer.highlight, { color: 'orange' },
            );
            if (!isHighlightDrawn && attempt + 1 < maxAttempts) {
                this._retryHighlight(view, cfi, attempt + 1);
            }
        }, delay);
    }

    /**
     * Cancel any pending retry timer.
     */
    private _cancelPendingRetry(): void {
        if (this._pendingRetryTimer !== null) {
            clearTimeout(this._pendingRetryTimer);
            this._pendingRetryTimer = null;
        }
    }

    /**
     * Synchronous version of redrawSearchAnnotation for retry use.
     */
    private _redrawSearchAnnotationSync(
        view: View,
        cfi: string,
        drawFn: OverlayerDrawFn,
        options: Record<string, unknown> = {},
    ): boolean {
        const key = `${SEARCH_PREFIX}${cfi}`;
        const resolved = view.resolveNavigation(cfi);
        if (!resolved) return false;

        const { index, anchor } = resolved;
        const contents = view.renderer.getContents();
        const content = contents
            .find((c) => c.index === index && c.overlayer);
        if (!content?.overlayer) {
            console.log(`[SearchService] retry: overlayer not ready yet, index=${index}`);
            return false;
        }

        const { overlayer, doc } = content;
        overlayer.remove(key);
        const range = doc ? (anchor as (doc: Document) => Range)(doc) : anchor as Range;
        overlayer.add(key, range, drawFn, options);
        console.log('[SearchService] retry SUCCESS, cfi:', cfi);
        return true;
    }

    /**
     * Remove and re-add a search annotation with the given draw function.
     * Returns true if the annotation was drawn, false if content was not ready.
     */
    private async _redrawSearchAnnotationAsync(
        view: View,
        cfi: string,
        drawFn: OverlayerDrawFn,
        options: Record<string, unknown> = {},
    ): Promise<boolean> {
        const key = `${SEARCH_PREFIX}${cfi}`;
        const resolved = view.resolveNavigation(cfi);
        if (!resolved) {
            console.log('[SearchService] redraw FAILED: resolveNavigation returned null, cfi:', cfi);
            return false;
        }

        const { index, anchor } = resolved;
        const contents = view.renderer.getContents();
        const contentsStr = contents.map((c) => `{index:${c.index}, overlayer:${!!c.overlayer}, doc:${!!c.doc}}`).join(', ');
        console.log(`[SearchService] redraw: resolved index=${index}, contents=[${contentsStr}]`);

        const content = contents
            .find((c) => c.index === index && c.overlayer);
        if (!content?.overlayer) {
            console.log(`[SearchService] redraw FAILED: no matching content with overlayer for index ${index}`);
            return false;
        }

        const { overlayer, doc } = content;
        overlayer.remove(key);
        const range = doc ? (anchor as (doc: Document) => Range)(doc) : anchor as Range;
        overlayer.add(key, range, drawFn, options);
        console.log('[SearchService] redraw SUCCESS, cfi:', cfi);
        return true;
    }

    /**
     * Clear all search highlights from the book.
     */
    clearSearch(): void {
        const { view } = this._foliateReaderRepositoryImpl;
        console.log('[SearchService] clearSearch called');
        this._cancelPendingRetry();
        this._currentCfi = null;
        view.clearSearch();
    }
}
