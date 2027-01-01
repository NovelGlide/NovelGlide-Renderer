import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { ScreenReaderPieceEntity } from '../entities/ScreenReaderPieceEntity';
import type { ScreenReaderDocumentRepository } from '../repositories/ScreenReaderDocumentRepository';
import type { ScreenReaderHostRepository } from '../repositories/ScreenReaderHostRepository';

/**
 * Gives the host what a screen reader reads (gotcha #57): the page in view
 * and the ones beside it, cut into pieces, each time one of them changes. The
 * host offers them to the screen reader in place of the page itself, and turns
 * the page when it moves on to a piece of a page beside.
 *
 * Does nothing until the host says a screen reader is on.
 */
export class ScreenReaderService {
    private _isOn: boolean = false;

    /** Whether the pages are being waited for: one reading covers every change till then. */
    private _isWaiting: boolean = false;

    /** The pieces last sent, by key. */
    private _sentPieces: ReadonlyMap<string, ScreenReaderPieceEntity> = new Map();

    constructor(
        private readonly _screenReaderHostRepository: ScreenReaderHostRepository,
        private readonly _screenReaderDocumentRepository: ScreenReaderDocumentRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
    ) {
        this._screenReaderHostRepository.listenScreenReaderOn(this._setOn.bind(this));
        this._screenReaderHostRepository.listenPiecePress(this._press.bind(this));
    }

    /** The page in view or one beside it may hold something else now, or stand elsewhere. */
    sendPages(): void {
        // A layout still settling is told of once it has.
        if (!this._isOn || this._isWaiting || this._foliateReaderRepository.isLayoutSettling) {
            return;
        }
        this._isWaiting = true;
        this._sendPagesAsync().catch((error: unknown) => {
            console.error('[ScreenReader] the pages could not be read', error);
        });
    }

    private async _sendPagesAsync(): Promise<void> {
        try {
            const nearbyPages = await this._foliateReaderRepository.readNearbyPagesAsync();
            if (!this._isOn || nearbyPages.length === 0) {
                return;
            }
            const pages = nearbyPages
                .map((page) => this._screenReaderDocumentRepository.readPage(page));
            this._sentPieces = new Map(
                pages.flatMap((page) => page.pieces).map((piece) => [piece.key, piece]),
            );
            this._screenReaderHostRepository.sendPages(pages);
        } finally {
            this._isWaiting = false;
        }
    }

    private _setOn(isOn: boolean): void {
        this._isOn = isOn;
        this._sentPieces = new Map();
        this.sendPages();
    }

    private _press(key: string): void {
        const piece = this._sentPieces.get(key);
        // The page may have changed since the host was told of the piece.
        if (piece !== undefined) {
            this._screenReaderDocumentRepository.press(piece);
        }
    }
}
