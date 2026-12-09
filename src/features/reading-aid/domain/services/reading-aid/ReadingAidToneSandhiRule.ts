import type { ReadingAidPinyinToneReader } from './ReadingAidPinyinToneReader';
import type { ReadingAidZhuyinToneReader } from './ReadingAidZhuyinToneReader';
import type { ReadingAidToneSandhiEntity } from '../../entities/ReadingAidToneSandhiEntity';
import { ReadingAidToneEnum } from '../../entities/ReadingAidToneEnum';

/**
 * The numeral chars (ordinal markers 第十百千萬億兆兩零〇, 漢字 一–九, ASCII + 全形 0–9).
 * A trailing 一 keeps 本調 when its predecessor's WHOLE matched word is made entirely of
 * these — distinguishing a counting 一 (二十一, 第十一: 二十/第十 are number words) from
 * a 一 whose predecessor word merely ends in a numeral char (統一一下: 統∉set → 統一 is
 * NOT a number word → the second 一 still sandhis). 一 itself is in the set, so a bare
 * counting run (一一…) keeps the trailing 一 at 本調. Does NOT contain 半.
 */
export const NUMBER_SET = new Set(
    ['第', '十', '百', '千', '萬', '億', '兆', '兩', '零', '〇', '一',
        '二', '三', '四', '五', '六', '七', '八', '九',
        '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
        '０', '１', '２', '３', '４', '５', '６', '７', '８', '９'],
);

/**
 * Mandarin 一/不 tone sandhi over the stored syllables of a text, word-boundary
 * aware, in the notation of the tone reader each call is given: the two
 * tables write tone differently.
 */
export class ReadingAidToneSandhiRule {
    /**
     * Rewrites [syllables], stored as [toneReader] reads them, in place, one
     * per UTF-16 unit of [text], with [metas] the per-unit context of the
     * match. Two mutually-exclusive branches per char
     * (so two rules never fight over one 一):
     *
     * Branch A — 成語典 idiom: when the char carries a read-aloud syllable
     * (`meta.readAloud`) the idiom's reading is authoritative — emit it verbatim
     * and skip the generic rule (數一數二 stays 本調, 一毛不拔 → ㄧˋ).
     *
     * Branch B — otherwise the generic rule:
     *   不: a base 不 becomes 二聲 before a 4th-tone syllable.
     *   一: a base 一 becomes 二聲 before a 4th-tone syllable and 四聲 before a
     *      1st/2nd/3rd-tone one; it keeps 本調 when its predecessor's whole word is
     *      a number word (二十一, 第十一), when it is a word-final multichar 一
     *      (統一), or when the next tone is neutral / there is no follower.
     *
     * Only a BASE 不 / 一 is rewritten, so a lexicalised reading the table already
     * encodes — 對不起 (`bu5`, 輕聲) or 一兒 (pre-sandhi'd) — is preserved.
     *
     * [findCitationSyllable] gives a character's own single-character reading, the
     * one that tells a contextual 輕聲 (which erases the underlying tone) from
     * the syllable's tone: 不是 → ㄅㄨˊ ㄕˋ recovers 是's fourth tone from it.
     */
    applyToneSandhi(
        toneReader: ReadingAidPinyinToneReader | ReadingAidZhuyinToneReader,
        text: string,
        syllables: string[],
        metas: ReadingAidToneSandhiEntity[],
        findCitationSyllable: (char: string) => string,
    ): void {
        // debt: 看一看 reduplication 輕聲 unhandled; non-成語典 enumeration 成語 (獨一無二…)
        // sandhi by rule — promote to a 成語典-gap override set if flagged on-device.
        for (let i = 0; i < text.length; i += 1) {
            const { readAloud } = metas[i];
            if (readAloud !== undefined) {
                // Branch A: 成語典 authoritative read-aloud — emit verbatim, skip rules.
                syllables[i] = readAloud;
            } else if (text[i] === '不') {
                this._applyBuSandhi(toneReader, text, syllables, metas, i, findCitationSyllable);
            } else if (text[i] === '一') {
                this._applyYiSandhi(toneReader, text, syllables, metas, i, findCitationSyllable);
            }
        }
    }

    /**
     * The effective tone of the syllable AFTER position `i`. A word-final 一/不
     * inside a multichar word has no in-word follower to sandhi against →
     * neutral (本調, 統一's 一). Otherwise reads the next syllable's tone
     * in-context, recovering a contextual 輕聲 from the following char's
     * single-char citation reading, so a non-neutral polyphone keeps its
     * in-context tone.
     */
    private _findNextEffectiveTone(
        toneReader: ReadingAidPinyinToneReader | ReadingAidZhuyinToneReader,
        text: string,
        syllables: string[],
        metas: ReadingAidToneSandhiEntity[],
        i: number,
        findCitationSyllable: (char: string) => string,
    ): ReadingAidToneEnum {
        // Word-final multichar 一/不 — no in-word follower; suppress the rewrite.
        if (metas[i].matchLen > 1 && metas[i].isWordFinal) {
            return ReadingAidToneEnum.Neutral;
        }
        const next = text[i + 1];
        // Text-final — no follower at all.
        if (next === undefined) {
            return ReadingAidToneEnum.Neutral;
        }
        const tone = toneReader.readTone(syllables[i + 1]);
        return tone === ReadingAidToneEnum.Neutral
            ? toneReader.readTone(findCitationSyllable(next))
            : tone;
    }

    /** 不: 二聲 before a 4th-tone syllable, unchanged otherwise. */
    private _applyBuSandhi(
        toneReader: ReadingAidPinyinToneReader | ReadingAidZhuyinToneReader,
        text: string,
        syllables: string[],
        metas: ReadingAidToneSandhiEntity[],
        i: number,
        findCitationSyllable: (char: string) => string,
    ): void {
        if (!toneReader.isBuBase(syllables[i])) {
            return;
        }
        const tone = this._findNextEffectiveTone(
            toneReader, text, syllables, metas, i, findCitationSyllable,
        );
        if (tone === ReadingAidToneEnum.Fourth) {
            syllables[i] = toneReader.spellBuSecondTone();
        }
    }

    /**
     * 一: 二聲 before 4th-tone, 四聲 before 1st/2nd/3rd (a number-word
     * predecessor is excluded; word-final 一 suppressed via neutral).
     */
    private _applyYiSandhi(
        toneReader: ReadingAidPinyinToneReader | ReadingAidZhuyinToneReader,
        text: string,
        syllables: string[],
        metas: ReadingAidToneSandhiEntity[],
        i: number,
        findCitationSyllable: (char: string) => string,
    ): void {
        if (!toneReader.isYiBase(syllables[i]) || metas[i - 1]?.isNumberWord) {
            return;
        }
        const tone = this._findNextEffectiveTone(
            toneReader, text, syllables, metas, i, findCitationSyllable,
        );
        if (tone === ReadingAidToneEnum.Fourth) {
            syllables[i] = toneReader.spellYiSecondTone();
        } else if (tone !== ReadingAidToneEnum.Neutral) {
            syllables[i] = toneReader.spellYiFourthTone();
        }
    }
}
