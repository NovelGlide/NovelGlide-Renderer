import type { ScreenReaderPageEntity } from '../entities/ScreenReaderPageEntity';

/** What Flutter tells of the device's screen reader, and what it is told for it. */
export interface ScreenReaderHostRepository {
    /** Calls [onChanged] with whether a screen reader is on. */
    listenScreenReaderOn(onChanged: (isOn: boolean) => void): void;

    /** Calls [onPressed] with the key of each piece the screen reader double-taps. */
    listenPiecePress(onPressed: (key: string) => void): void;

    /** Hands Flutter the page in view and the ones beside it, in place of those before. */
    sendPages(pages: readonly ScreenReaderPageEntity[]): void;
}
