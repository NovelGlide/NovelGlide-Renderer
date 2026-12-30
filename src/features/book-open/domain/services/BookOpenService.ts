import { FoliatePageMoveKindEnum } from '../../../../core/foliate/domain/entities/FoliatePageMoveKindEnum';
import { BookOpenChapterLoadFailureEntity } from '../entities/BookOpenChapterLoadFailureEntity';
import type { BookOpenHostRepository } from '../repositories/BookOpenHostRepository';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { PageNavigationService } from '../../../page-navigation/domain/services/PageNavigationService';
import type { ReadAloudService } from '../../../read-aloud/domain/services/ReadAloudService';

/**
 * Opens the book: Flutter's `main` route, and what it tells Flutter while it
 * does — `loadDone`, `loadFailed` and `chapterLoadFailed`.
 */
export class BookOpenService {
    /** Whether `main` has sent `loadDone`, so the Dart reader is in its loaded state. */
    private _isLoadDone: boolean = false;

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

    constructor(
        private readonly _bookOpenHostRepository: BookOpenHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _readAloudService: ReadAloudService,
        private readonly _pageNavigationService: PageNavigationService,
    ) {
        this._bookOpenHostRepository.listenMain(this._openBookAsync.bind(this));
    }

    /**
     * Tells Flutter why the section the active view just showed is blank,
     * when its document was refused or could not be reached. Called on every
     * `load` of the active view — a section it loaded itself, or one a preload slot
     * loaded and the coordinator promoted, replaying the slot's `load` — so
     * the notice comes when the blank section comes on screen, never while
     * it only sits preloaded.
     */
    reportChapterLoadFailure(sectionIndex: number): void {
        const sectionName = this._foliateReaderRepository.view.book.sections[sectionIndex].id;
        const cause = this._foliateReaderRepository.findChapterLoadFailure(sectionIndex);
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

    private async _openBookAsync(destination: string | null): Promise<void> {
        // Top-level guard: any throw in the open path (a corrupt / unparseable
        // EPUB makes view.open reject, the fetch fails, etc.) otherwise leaves
        // loadDone unsent and the host reader hanging on its loading state
        // forever. Signal loadFailed so the Dart state machine can surface the
        // error. A signal-less hang (paint never confirmed) is caught by the
        // Dart-side render timeout instead. An unresolvable destination is NOT
        // a failure — the book opens at the start of its chapter, or of the
        // book, and still reaches loadDone.
        try {
            await this._foliateReaderRepository.openBookAsync();
            // Playback and availability belong to the native Dart player; the
            // renderer only paints the highlight the Dart clock points at. The
            // TOC titles go to Dart so the lock screen can name the chapter a
            // read-aloud voice reads.
            this._readAloudService.handleBookOpened();
            this._readAloudService.reportToc();

            // Navigate to the saved position, falling back to a start.
            // Distinguish a fresh book with no saved position (silent, normal)
            // from a real saved position / bookmark that could not resolve —
            // the user should be told that the latter couldn't be opened.
            const hasReached = await this._foliateReaderRepository
                .gotoAsync(destination, FoliatePageMoveKindEnum.Opening);
            const isDestinationUnresolved = !hasReached && Boolean(destination);

            // Disable native swipe handling — Flutter manages page turn
            // gestures and animation on the native side.
            this._pageNavigationService.setGestureEnabled(false);

            this._bookOpenHostRepository.sendLoadDone();
            this._isLoadDone = true;

            // The opening chapter failed to load while the book opened: told
            // now, in the loaded state, like the notice below.
            if (this._chapterLoadFailureBeforeLoadDone !== null) {
                this._tellChapterLoadFailure(this._chapterLoadFailureBeforeLoadDone);
                this._chapterLoadFailureBeforeLoadDone = null;
            }

            // The book opened at the start of the chapter, or of the book,
            // because the requested position couldn't be found (stale bookmark
            // / reading position). Tell the host so the user isn't silently
            // dropped at page 1. Sent AFTER loadDone: the host tells the user
            // only while the reader is in the loaded state.
            if (isDestinationUnresolved) {
                this._pageNavigationService.sendNavigationFailed();
            }
        } catch (e) {
            console.error('[Main] FAILED to open book:', e);
            this._bookOpenHostRepository.sendLoadFailed();
        }
    }

    private _tellChapterLoadFailure(failure: BookOpenChapterLoadFailureEntity): void {
        this._toldChapterLoadFailures.add(failure.sectionName);
        this._bookOpenHostRepository.sendChapterLoadFailed(failure.cause);
    }
}
