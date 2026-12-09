import { BookOpenChapterLoadFailedDto } from '../../data/data_transfer_objects/BookOpenChapterLoadFailedDto';
import { BookOpenMainDto } from '../../data/data_transfer_objects/BookOpenMainDto';
import { BookOpenChapterLoadFailureEntity } from '../entities/BookOpenChapterLoadFailureEntity';
import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { FoliateBookEntryDataSource } from '../../../../core/foliate/data/data_sources/FoliateBookEntryDataSource';
import type { PageNavigationService } from '../../../page-navigation/domain/services/PageNavigationService';
import type { ReadAloudService } from '../../../read-aloud/domain/services/ReadAloudService';

/** What the container hands a `BookOpenService`. */
export interface BookOpenServiceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    readonly readAloudService: ReadAloudService;
    readonly pageNavigationService: PageNavigationService;
}

/**
 * Opens the book: Flutter's `main` route, and what it tells Flutter while it
 * does — `loadDone`, `loadFailed` and `chapterLoadFailed`.
 */
export class BookOpenService {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;
    private readonly _foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    private readonly _readAloudService: ReadAloudService;
    private readonly _pageNavigationService: PageNavigationService;

    /** Whether `main` has sent `loadDone`, so the Dart reader is in its loaded state. */
    private _isLoadDone: boolean = false;

    /** The loader of the book being opened; set by `main`, before any section loads. */
    private _bookEntryLoader: FoliateBookEntryDataSource | null = null;

    /**
     * A chapter refusal reported before `loadDone` — the opening chapter's —
     * held for `main` to send once the reader is loaded.
     */
    private _chapterLoadFailureBeforeLoadDone: BookOpenChapterLoadFailureEntity | null = null;

    /**
     * The sections Flutter has been told are blank. Each is told once for as
     * long as the page lives, and the Dart reader loads a fresh page for
     * every book open (and every retry), so going back to a refused chapter
     * says nothing new while reopening the book tells it again.
     */
    private readonly _toldChapterLoadFailures = new Set<string>();

    constructor({
        flutterChannelDataSource,
        foliateReaderRepositoryImpl,
        readAloudService,
        pageNavigationService,
    }: BookOpenServiceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
        this._foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
        this._readAloudService = readAloudService;
        this._pageNavigationService = pageNavigationService;

        this._flutterChannelDataSource.register('main', this._openBookAsync.bind(this));
    }

    /**
     * Tells Flutter why the section the active view just showed is blank,
     * when the book's loader refused its document. Called on every `load` of
     * the active view — a section it loaded itself, or one a preload slot
     * loaded and the coordinator promoted, replaying the slot's `load` — so
     * the notice comes when the blank section comes on screen, never while
     * it only sits preloaded.
     */
    reportChapterLoadFailure(sectionIndex: number): void {
        const { book } = this._foliateReaderRepositoryImpl.view;
        const sectionName = book.sections[sectionIndex].id;
        const cause = this._bookEntryLoader!.findChapterLoadFailure(book, sectionName);
        if (cause === null || this._toldChapterLoadFailures.has(sectionName)) {
            // The section's document loaded, was refused naming no cause, or
            // Flutter was already told about it: there is nothing new to tell.
            return;
        }
        const failure = new BookOpenChapterLoadFailureEntity(sectionName, cause);
        if (!this._isLoadDone) {
            // Before `loadDone` the Dart reader is still loading: held until
            // `main` sends it.
            this._chapterLoadFailureBeforeLoadDone = failure;
            return;
        }
        this._tellChapterLoadFailure(failure);
    }

    private async _openBookAsync(data: unknown): Promise<void> {
        const { destination } = BookOpenMainDto.parse(data);

        // Top-level guard: any throw in the open path (a corrupt / unparseable
        // EPUB makes view.open reject, the fetch fails, etc.) otherwise leaves
        // loadDone unsent and the host reader hanging on its loading state
        // forever. Signal loadFailed so the Dart state machine can surface the
        // error. A signal-less hang (paint never confirmed) is caught by the
        // Dart-side render timeout instead. An unresolvable destination is NOT
        // a failure — it falls back to the book start and still reaches
        // loadDone.
        try {
            // The book's file list, then a foliate EPUB read through it one
            // entry at a time — never the whole file (FoliateBookEntryDataSource).
            const loader = await FoliateBookEntryDataSource.fetchAsync();
            this._bookEntryLoader = loader;
            await this._foliateReaderRepositoryImpl.openBookAsync(loader);
            // Playback and availability belong to the native Dart player; the
            // renderer only paints the highlight the Dart clock points at. The
            // TOC titles go to Dart so the lock screen can name the chapter a
            // read-aloud voice reads.
            this._readAloudService.handleBookOpened();
            this._readAloudService.reportToc();

            // Navigate to the saved position, falling back to the start.
            // Distinguish a fresh book with no saved position (silent, normal)
            // from a real saved position / bookmark that could not resolve —
            // the latter falls back to the book start and the user should be
            // told their location couldn't be opened.
            const isDestinationUnresolved = await this._foliateReaderRepositoryImpl.goToStartAsync(destination);

            // Disable native swipe handling — Flutter manages page turn
            // gestures and animation on the native side.
            this._pageNavigationService.setGestureEnabled(false);

            this._flutterChannelDataSource.send('loadDone');
            this._isLoadDone = true;

            // The opening chapter failed to load while the book opened: told
            // now, in the loaded state, like the notice below.
            if (this._chapterLoadFailureBeforeLoadDone !== null) {
                this._tellChapterLoadFailure(this._chapterLoadFailureBeforeLoadDone);
                this._chapterLoadFailureBeforeLoadDone = null;
            }

            // The book opened at the start because the requested position was
            // unresolvable (stale bookmark / reading position). Tell the host
            // so the user isn't silently dropped at page 1. Sent AFTER
            // loadDone: the host shows this notice only while the reader is
            // in the loaded state.
            if (isDestinationUnresolved) {
                this._pageNavigationService.tellNavigationFailed();
            }
        } catch (e) {
            console.error('[Main] FAILED to open book:', e);
            this._flutterChannelDataSource.send('loadFailed');
        }
    }

    private _tellChapterLoadFailure(failure: BookOpenChapterLoadFailureEntity): void {
        this._toldChapterLoadFailures.add(failure.sectionName);
        this._flutterChannelDataSource.send('chapterLoadFailed', new BookOpenChapterLoadFailedDto(failure.cause));
    }
}
