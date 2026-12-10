/**
 * What the 一/不 tone sandhi needs to know of one character, found when the
 * text is matched against the table, one per character.
 *
 * [matchLen] / [isWordFinal]: the matched word this character belongs to and
 * whether it is that word's last. A word-final 一/不 of a longer word has no
 * follower inside the word, so it keeps its own tone (統一's 一).
 * [isNumberWord]: the whole matched word is numerals, so a 一 after it keeps
 * its own tone (二十一, 第十一).
 * [readAloud]: this character's syllable in a 成語典 idiom's read-aloud form,
 * given as it is; none when there is none.
 */
export class ReadingAidToneSandhiEntity {
    constructor(
        readonly matchLen: number,
        readonly isWordFinal: boolean,
        readonly isNumberWord: boolean,
        readonly readAloud: string | undefined,
    ) {}
}
