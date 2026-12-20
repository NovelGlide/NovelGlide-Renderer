import type { ReadingAidWordEntity } from '../../../reading-aid/domain/entities/ReadingAidWordEntity';
import type { LookupEnglishWordEntity } from '../entities/LookupEnglishWordEntity';
import type { LookupRectEntity } from '../entities/LookupRectEntity';

/** What Flutter asks of the lookup popover, and what it is told back. */
export interface LookupHostRepository {
    /** Calls [onClear] on each `clearLookupHighlight`: Flutter dismissed the popover. */
    listenClearLookupHighlight(onClear: () => void): void;

    /** Hands [onColor] each CSS colour `setLookupHighlightColor` sends. */
    listenLookupHighlightColor(onColor: (color: string) => void): void;

    /** Tells Flutter the reader tapped [word] at [cfi], shown in [rect]. */
    sendWordTapped(word: ReadingAidWordEntity, cfi: string, rect: LookupRectEntity): void;

    /** Tells Flutter the reader tapped the English [word] at [cfi], shown in [rect]. */
    sendEnglishWordTapped(word: LookupEnglishWordEntity, cfi: string, rect: LookupRectEntity): void;

    /** Asks Flutter to close the popover. */
    sendLookupDismissRequested(): void;

    /** Tells Flutter a lookup failed, with nothing of the book. */
    sendReadingAidError(): void;
}
