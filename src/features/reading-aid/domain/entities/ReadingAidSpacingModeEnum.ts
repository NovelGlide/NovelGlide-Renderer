/**
 * Where the reading overlays sit, which decides the room the aid
 * reserves on a document: `Above` (pinyin / Japanese furigana) needs extra line-height;
 * `Right` (zhuyin) needs a right-side column via letter-spacing; `Off` none.
 * Internal only; the values never leave the renderer.
 */
export enum ReadingAidSpacingModeEnum {
    Off,
    Above,
    Right,
}
