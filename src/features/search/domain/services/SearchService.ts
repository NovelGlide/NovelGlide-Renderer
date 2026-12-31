import { Overlayer } from '@foliate/overlayer.js';
import type { OverlayerDrawFn } from '@foliate/overlayer.js';
import type { SearchExcerpt, SearchResult, View } from '@foliate/view.js';

import type { FoliateLoadedContent } from '../../../../core/foliate/types/FoliateLoadedContent';
import type { FoliateSearchSubitem } from '../../../../core/foliate/types/FoliateSearchSubitem';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { TextMarkColorRepository } from '../../../text-mark/domain/repositories/TextMarkColorRepository';
import { SearchPreloadedPageMarksEntity } from '../entities/SearchPreloadedPageMarksEntity';
import { SearchResultEntity } from '../entities/SearchResultEntity';
import type { SearchHostRepository } from '../repositories/SearchHostRepository';

const SEARCH_PREFIX = 'foliate-search:';

/** The colour the current match is filled with: orange. */
const CURRENT_MATCH_COLOR = '#ffa500';

/** The colour of the frames round the other matches: red. */
const OTHER_MATCH_COLOR = '#ff0000';

const NO_CFIS: ReadonlySet<string> = new Set();

export class SearchService {
    private _currentCfi: string | null = null;
    private _searchController: AbortController | null = null;
    private _pendingRetryTimer: number | null = null;

    /**
     * The CFIs of the matches marked in each view. foliate outlines those of a
     * search as it finds them, in the view the search ran in alone; the ones
     * the reader picked are marked in whichever view was in viewport then.
     */
    private readonly _markedCfis = new WeakMap<View, Set<string>>();

    /** The marks drawn on each off-screen view by {@link drawOnPreloadedPage}. */
    private readonly _preloadedPageMarks = new WeakMap<View, SearchPreloadedPageMarksEntity>();

    constructor(
        private readonly _searchHostRepository: SearchHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _textMarkColorRepository: TextMarkColorRepository,
    ) {
        this._searchHostRepository.listenSearchInWholeBook(this.searchInWholeBookAsync.bind(this));
        this._searchHostRepository.listenClearSearch(this.clearSearch.bind(this));
        this._searchHostRepository.listenCurrentSearchResult(
            this.setCurrentSearchResultAsync.bind(this),
        );
    }

    /**
     * Search in the whole book using foliate-js's built-in search.
     * Aborts the search before it, so a stale search discards its results
     * when the user types faster than the search completes.
     *
     * Every search that is still the current one ends in exactly one message
     * to Flutter: `setSearchResultList`, or `searchFailed` when anything
     * inside the search throws (gotcha #37). One the host cleared
     * ({@link clearSearch}) ends in none.
     */
    async searchInWholeBookAsync(q: string): Promise<void> {
        const { view } = this._foliateReaderRepository;
        this._searchController?.abort();
        const controller = new AbortController();
        this._searchController = controller;
        const { signal } = controller;
        const results: SearchResultEntity[] = [];
        const markedCfis = new Set<string>();
        this._markedCfis.set(view, markedCfis);

        try {
            // foliate tells the frame it draws round a match nothing but its boxes. They are
            // in the one section the view holds; of a fixed-layout spread, where they may
            // be on either page, the first counts for both.
            const draw = this._textMarkColorRepository.buildLineDrawFnAtBoxes(
                () => view.renderer.getContents()[0].doc,
                OTHER_MATCH_COLOR,
                Overlayer.outline,
            );
            for await (const result of view.search({ query: q, draw })) {
                if (signal.aborted) {
                    return;
                }
                if (result === 'done') {
                    break;
                }
                for (const item of this._listSubitems(result)) {
                    results.push(new SearchResultEntity(item.cfi, this._joinExcerpt(item.excerpt)));
                    markedCfis.add(item.cfi);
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
            this._searchHostRepository.sendPageMarksRepainted();
            this._searchHostRepository.sendSearchFailed();
            return;
        }

        this._searchHostRepository.sendPageMarksRepainted();
        this._searchHostRepository.sendSearchResultList(results);
    }

    /** The matches a result carries; none for a progress report. */
    private _listSubitems(result: SearchResult): FoliateSearchSubitem[] {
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
        const { view } = this._foliateReaderRepository;
        console.log('[SearchService] setCurrentSearchResult called, cfi:', cfi);

        // Cancel any pending retry from a previous navigation.
        this._cancelPendingRetry();

        // Revert the previous current match back to outline.
        if (this._currentCfi) {
            console.log('[SearchService] Reverting previous highlight, cfi:', this._currentCfi);
            this._redrawSearchAnnotation(view, this._currentCfi, false);
        }

        // Draw the new current match with a filled highlight.
        this._currentCfi = cfi;
        const isHighlightDrawn = this._redrawSearchAnnotation(view, cfi, true);

        // If the highlight failed (chapter not loaded yet), retry with
        // a short delay. The goto async operation typically completes
        // within ~100ms, after which the overlayer is ready.
        if (isHighlightDrawn) {
            this._searchHostRepository.sendPageMarksRepainted();
        } else {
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
            const isHighlightDrawn = this._redrawSearchAnnotation(view, cfi, true);
            if (isHighlightDrawn) {
                this._searchHostRepository.sendPageMarksRepainted();
            } else if (attempt + 1 < maxAttempts) {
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
     * Remove and re-add a search annotation, as the current match or as another.
     * Returns true if the annotation was drawn, false if content was not ready.
     */
    private _redrawSearchAnnotation(view: View, cfi: string, isCurrent: boolean): boolean {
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
        overlayer.add(key, range, this._buildMatchDrawFn(range, isCurrent));
        this._noteMarked(view, cfi);
        console.log('[SearchService] redraw SUCCESS, cfi:', cfi);
        return true;
    }

    /** Draws the match at [range]: filled when it's the current one, else framed. */
    private _buildMatchDrawFn(range: Range, isCurrent: boolean): OverlayerDrawFn {
        return isCurrent
            ? this._textMarkColorRepository.buildFillDrawFn(range, CURRENT_MATCH_COLOR)
            : this._textMarkColorRepository
                .buildLineDrawFn(range, OTHER_MATCH_COLOR, Overlayer.outline);
    }

    private _noteMarked(view: View, cfi: string): void {
        const markedCfis = this._markedCfis.get(view) ?? new Set<string>();
        this._markedCfis.set(view, markedCfis.add(cfi));
    }

    /**
     * Clear all search highlights from the book, and end a search that is
     * still running: foliate would go on marking the matches it finds. It
     * reports each section before it marks it, so an aborted search marks no
     * more.
     */
    clearSearch(): void {
        const { view } = this._foliateReaderRepository;
        console.log('[SearchService] clearSearch called');
        this._searchController?.abort();
        this._cancelPendingRetry();
        this._currentCfi = null;
        this._markedCfis.delete(view);
        view.clearSearch();
        this._searchHostRepository.sendPageMarksRepainted();
    }

    /**
     * Marks the matches on [view], an off-screen one about to be photographed,
     * as they are marked in viewport: a second layout of the section in
     * viewport takes that section's marks, and any other view none, as foliate
     * gives it none when the reader turns to it.
     */
    drawOnPreloadedPage(view: View): void {
        const [content] = view.renderer.getContents();
        const { overlayer } = content;
        const cfis = this._findMarkedInViewport(content.index);
        const marks = new SearchPreloadedPageMarksEntity(cfis, cfis.size, this._currentCfi);
        const drawnMarks = this._preloadedPageMarks.get(view);
        if (overlayer !== undefined && !marks.isSameAs(drawnMarks)) {
            for (const cfi of drawnMarks?.cfis ?? []) {
                overlayer.remove(`${SEARCH_PREFIX}${cfi}`);
            }
            this._drawMatches(view, content, overlayer, cfis);
            this._preloadedPageMarks.set(view, marks);
        }
    }

    /** The matches marked in viewport, none unless it shows section [index]. */
    private _findMarkedInViewport(index: number): ReadonlySet<string> {
        const { view } = this._foliateReaderRepository;
        const isInViewport = view.renderer.getContents()[0].index === index;
        return (isInViewport ? this._markedCfis.get(view) : undefined) ?? NO_CFIS;
    }

    /** Marks those of [cfis] that are in the section [view] holds, [content]. */
    private _drawMatches(
        view: View,
        { index, doc }: FoliateLoadedContent,
        overlayer: Overlayer,
        cfis: ReadonlySet<string>,
    ): void {
        for (const cfi of cfis) {
            const resolved = view.resolveNavigation(cfi);
            if (resolved?.index === index) {
                const range = (resolved.anchor as (d: Document) => Range)(doc);
                overlayer.add(
                    `${SEARCH_PREFIX}${cfi}`,
                    range,
                    this._buildMatchDrawFn(range, cfi === this._currentCfi),
                );
            }
        }
    }
}
