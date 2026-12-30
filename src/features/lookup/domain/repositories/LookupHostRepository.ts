import type { LookupHighlightExtentEntity } from '../entities/LookupHighlightExtentEntity';
import type { LookupRectEntity } from '../entities/LookupRectEntity';
import type { LookupTappedWordEntity } from '../entities/LookupTappedWordEntity';

/** What Flutter asks of the lookup popover, and what it is told back. */
export interface LookupHostRepository {
    /** Calls [onClear] on each `clearLookupHighlight`: Flutter dismissed the popover. */
    listenClearLookupHighlight(onClear: () => void): void;

    /** Hands [onColor] each CSS colour `setLookupHighlightColor` sends. */
    listenLookupHighlightColor(onColor: (color: string) => void): void;

    /** Hands [onExtent] what each `setLookupHighlightExtent` says the highlight is to cover. */
    listenLookupHighlightExtent(onExtent: (extent: LookupHighlightExtentEntity) => void): void;

    /** Calls [onLookUpAgain] on each `lookUpAgain`: the text can be cut into words now. */
    listenLookUpAgain(onLookUpAgain: () => void): void;

    /** Tells Flutter the reader tapped [word] at [cfi], shown in [rect]. */
    sendWordTapped(word: LookupTappedWordEntity, cfi: string, rect: LookupRectEntity): void;

    /** Asks Flutter to close the popover. */
    sendLookupDismissRequested(): void;

    /** Tells Flutter a lookup failed, with nothing of the book. */
    sendReadingAidError(): void;
}
