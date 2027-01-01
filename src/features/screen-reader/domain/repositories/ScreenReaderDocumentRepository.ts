import type { FoliateNearbyPageEntity } from '../../../../core/foliate/domain/entities/FoliateNearbyPageEntity';
import type { ScreenReaderPageEntity } from '../entities/ScreenReaderPageEntity';
import type { ScreenReaderPieceEntity } from '../entities/ScreenReaderPieceEntity';

/** What the pages of the book hold for a screen reader. */
export interface ScreenReaderDocumentRepository {
    /** [page] cut into the pieces a screen reader stops at. */
    readPage(page: FoliateNearbyPageEntity): ScreenReaderPageEntity;

    /** Does what a tap on [piece] does; nothing for one a tap does nothing with. */
    press(piece: ScreenReaderPieceEntity): void;
}
