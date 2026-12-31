import type { ReadingAidBookScriptEnum } from '../entities/ReadingAidBookScriptEnum';
import type { ReadingAidNotationEnum } from '../entities/ReadingAidNotationEnum';
import type { ReadingAidSettingsEntity } from '../entities/ReadingAidSettingsEntity';

/** What Flutter asks of the reading aid, and what it is told back. */
export interface ReadingAidHostRepository {
    /** Hands [onSettings] the settings each `setReadingAid` sends, read leniently. */
    listenReadingAid(onSettings: (settings: ReadingAidSettingsEntity) => void): void;

    /** Hands [onNotation] the notation of each reading file `setReadingData` says can be loaded. */
    listenReadingData(onNotation: (notation: ReadingAidNotationEnum) => void): void;

    /** Hands [onScript] the script of each word list `setWordList` says can be loaded. */
    listenWordList(onScript: (script: ReadingAidBookScriptEnum) => void): void;

    /** Tells Flutter which script the book is written in. */
    sendBookScript(script: ReadingAidBookScriptEnum): void;

    /** Tells Flutter the aid failed, with nothing of the book. */
    sendReadingAidError(): void;

    /** Tells Flutter the readings on the page in view changed. */
    sendPageMarksRepainted(): void;
}
