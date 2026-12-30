/**
 * Unit tests for `ReadingAidZhContextRule`
 * (src/features/reading-aid/domain/services/reading-aid/ReadingAidZhContextRule.ts) — the generic
 * step that reads a word by the text around it — and for the shipped rule file
 * it reads, `test/fixtures/reading_map/taiwan_context_rules.txt`.
 *
 * The sentences are matched against the shipped 教育部 table: whether a
 * character stands in a word of its own is the table's to say.
 */

import * as fs from 'fs';

import { ReadingAidZhContextRule } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhContextRule';
import { ReadingAidZhVariantMapper } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhVariantMapper';
import { ReadingAidZhWordMatcher } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhWordMatcher';
import { resolveRepoPath } from '../../../../../support/RepoPath';

const RULES_TEXT = fs.readFileSync(resolveRepoPath('test/fixtures/reading_map/taiwan_context_rules.txt'), 'utf-8');
const MARKED_SENTENCES = fs
    .readFileSync(resolveRepoPath('test/fixtures/reading_context/sentences.txt'), 'utf-8')
    .split('\n')
    .filter((line) => line !== '' && !line.startsWith('#'));
const RULE_LINES = RULES_TEXT.split('\n').filter((line) => line !== '' && !line.startsWith('#'));

describe('ReadingAidZhContextRule', () => {
    const variantMapper = new ReadingAidZhVariantMapper();
    const wordMatcher = new ReadingAidZhWordMatcher(variantMapper);
    const contextRule = new ReadingAidZhContextRule();
    const table = wordMatcher.parseTable(
        fs.readFileSync(resolveRepoPath('test/fixtures/reading_map/taiwan_reading_map.txt'), 'utf-8'),
    );
    const variants = variantMapper.parseVariants(
        fs.readFileSync(resolveRepoPath('test/fixtures/reading_map/taiwan_variant_map.txt'), 'utf-8'),
    );

    /** The syllables of [text] after the rules of [rulesText]. */
    function applyRules(rulesText: string, text: string): string[] {
        const { syllables, metas } = wordMatcher.match(table, variants, text);
        contextRule.applyContextReadings(contextRule.parseRules(rulesText), text, syllables, metas);
        return syllables;
    }

    describe('the step', () => {
        let warnSpy: jest.SpyInstance;
        beforeEach(() => {
            warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        });
        afterEach(() => {
            warnSpy.mockRestore();
        });

        it('reads the text right before and right after the word', () => {
            expect(applyRules('天\t甲|乙\t丙|丁\tX\n', '乙天丁')[1]).toBe('X');
            expect(applyRules('天\t甲|乙\t丙|丁\tX\n', '甲大天丁')[2]).toBe('ㄊㄧㄢ');
            expect(applyRules('天\t甲|乙\t丙|丁\tX\n', '甲天大丁')[1]).toBe('ㄊㄧㄢ');
        });

        it('takes the first rule that holds, and - keeps the reading of the table', () => {
            const rules = '天\t甲\t\t-\n天\t\t丁\tX\n天\t\t\tY\n';
            expect(applyRules(rules, '甲天丁')[1]).toBe('ㄊㄧㄢ');
            expect(applyRules(rules, '乙天丁')[1]).toBe('X');
            expect(applyRules(rules, '乙天丙')[1]).toBe('Y');
        });

        it('sees three characters on each side', () => {
            expect(applyRules('天\t甲乙丙\t\tX\n', '甲乙丙天')[3]).toBe('X');
            expect(applyRules('天\t丁甲乙丙\t\tX\n', '丁甲乙丙天')[4]).toBe('ㄊㄧㄢ');
            expect(applyRules('天\t\t甲乙丙$\tX\n', '天甲乙丙丁')[0]).toBe('X');
        });

        it('changes the last character of a longer word, and none inside a word with no rule', () => {
            expect(applyRules('銀行\t\t\tX\n', '銀行大')).toEqual(['ㄧㄣˊ', 'X', 'ㄉㄚˋ']);
            expect(applyRules('行\t\t\tX\n', '銀行大')).toEqual(['ㄧㄣˊ', 'ㄏㄤˊ', 'ㄉㄚˋ']);
        });

        it('changes as many of the last characters as the rule has readings', () => {
            expect(applyRules('銀行\t\t\tX Y\n', '大銀行大')).toEqual(['ㄉㄚˋ', 'X', 'Y', 'ㄉㄚˋ']);
        });

        it('leaves a word that is the whole text alone', () => {
            expect(applyRules('天\t\t\tX\n', '天')).toEqual(['ㄊㄧㄢ']);
        });

        it('handles an empty text and characters the table lacks', () => {
            expect(applyRules('天\t\t\tX\n', '')).toEqual([]);
            expect(applyRules('天\t\t\tX\n', 'a𠀀天')).toEqual(['', '', '', 'X']);
        });

        it.each([
            ['too few columns', '天\t甲\tX'],
            ['no word', '\t甲\t\tX'],
            ['no reading', '天\t甲\t\t'],
            ['more readings than the word has characters', '天\t甲\t\tX Y'],
            ['a broken pattern', '天\t[甲\t\tX'],
            ['too few columns for a word of three characters', '為什麼\t甲'],
            ['no word and a kept reading', '\t甲\t\t-'],
        ])('skips a line with %s, warns and keeps the others', (_, line) => {
            expect(applyRules(`# header\n\n${line}\n天\t乙\t\tY\n`, '乙天')[1]).toBe('Y');
            expect(warnSpy).toHaveBeenCalledWith(
                `[ReadingAidZhContextRule] malformed rule skipped: ${line}`,
            );
        });

        it('names only the first 20 characters of a skipped line', () => {
            contextRule.parseRules(`天\t${'甲'.repeat(30)}`);
            expect(warnSpy).toHaveBeenCalledWith(
                `[ReadingAidZhContextRule] malformed rule skipped: 天\t${'甲'.repeat(18)}`,
            );
        });
    });

    describe('the shipped rules', () => {
        it('every line parses', () => {
            const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            const { rulesByWord } = contextRule.parseRules(RULES_TEXT);

            expect(warnSpy).not.toHaveBeenCalled();
            expect([...rulesByWord.values()].flat()).toHaveLength(RULE_LINES.length);
            warnSpy.mockRestore();
        });

        it('no pattern has a lookbehind, which WebKit lacks before iOS 16.4', () => {
            expect(RULE_LINES.filter((line) => /\(\?<[=!]/.test(line))).toEqual([]);
        });

        it('every word is a word of the reading table', () => {
            const words = RULE_LINES.map((line) => line.split('\t')[0]);
            expect(words.filter((word) => !table.readings.has(word))).toEqual([]);
        });

        /** The reading of the character of [markedText] marked with 〔〕. */
        function findMarkedReading(markedText: string): string {
            return applyRules(RULES_TEXT, markedText.replace(/[〔〕]/g, ''))[markedText.indexOf('〔')];
        }

        it.each([
            ['文中的換〔行〕', 'ㄏㄤˊ'],
            ['寫了兩〔行〕字', 'ㄏㄤˊ'],
            ['第二〔行〕寫著', 'ㄏㄤˊ'],
            ['〔行〕間寫滿了字', 'ㄏㄤˊ'],
            ['他的德〔行〕', 'ㄒㄧㄥˋ'],
            ['一〔行〕字', 'ㄏㄤˊ'],
            ['和他同〔行〕', 'ㄒㄧㄥˊ'],
            ['〔為〕了這件事', 'ㄨㄟˋ'],
            ['先生〔為〕了他', 'ㄨㄟˋ'],
            ['〔為〕自己打算', 'ㄨㄟˋ'],
            ['〔為〕此事煩惱', 'ㄨㄟˋ'],
            ['只〔為〕吃飯', 'ㄨㄟˋ'],
            ['不是〔為〕錢', 'ㄨㄟˋ'],
            ['這人〔長〕得很高', 'ㄓㄤˇ'],
            ['〔長〕滿了草', 'ㄓㄤˇ'],
            ['頭上〔長〕著兩隻角', 'ㄓㄤˇ'],
            ['孩子〔長〕不大', 'ㄓㄤˇ'],
            ['他是我〔長〕兄', 'ㄓㄤˇ'],
            ['那營〔長〕走了', 'ㄓㄤˇ'],
            ['慢慢〔地〕抬起頭', '˙ㄉㄜ'],
            ['忽然〔地〕想起來', '˙ㄉㄜ'],
            ['高興〔地〕說', '˙ㄉㄜ'],
            ['忍不住〔地〕問', '˙ㄉㄜ'],
            ['等一〔會〕兒', 'ㄏㄨㄟˇ'],
            ['這〔會〕子才來', 'ㄏㄨㄟˇ'],
            ['坐了一〔會〕，', 'ㄏㄨㄟˇ'],
            ['〔會〕稽山', 'ㄍㄨㄟˋ'],
            ['自〔個〕兒去', 'ㄍㄜˇ'],
            ['去〔還〕書', 'ㄏㄨㄢˊ'],
            ['一定要〔還〕。', 'ㄏㄨㄢˊ'],
            ['拿來〔還〕給他', 'ㄏㄨㄢˊ'],
            ['交給〔還〕他', 'ㄏㄨㄢˊ'],
            ['到了三〔更〕', 'ㄍㄥ'],
            ['三〔更〕多天', 'ㄍㄥ'],
            ['〔更〕深人靜', 'ㄍㄥ'],
            ['我〔兒〕，你來', 'ㄦˊ'],
            ['他病〔倒〕了', 'ㄉㄠˇ'],
            ['〔倒〕在地上', 'ㄉㄠˇ'],
            ['他〔倒〕下去', 'ㄉㄠˇ'],
        ])('%s → %s', (markedText, reading) => {
            expect(findMarkedReading(markedText)).toBe(reading);
        });

        it.each([
            ['這件事〔行〕不通', 'ㄒㄧㄥˊ'],
            ['旅〔行〕間', 'ㄒㄧㄥˊ'],
            ['應分當〔行〕的事', 'ㄒㄧㄥˊ'],
            ['一〔行〕三人', 'ㄒㄧㄥˊ'],
            ['他們一〔行〕走了', 'ㄒㄧㄥˊ'],
            ['總統一〔行〕抵達', 'ㄒㄧㄥˊ'],
            ['代表團一〔行〕今天到', 'ㄒㄧㄥˊ'],
            ['他的同〔行〕', 'ㄏㄤˊ'],
            ['業界同〔行〕', 'ㄏㄤˊ'],
            ['同〔行〕們', 'ㄏㄤˊ'],
            ['同〔行〕競爭', 'ㄏㄤˊ'],
            ['最〔為〕這樣', 'ㄨㄟˊ'],
            ['身〔為〕國王', 'ㄨㄟˊ'],
            ['分〔為〕這幾類', 'ㄨㄟˊ'],
            ['〔為〕我所用', 'ㄨㄟˊ'],
            ['拖〔長〕了聲音', 'ㄔㄤˊ'],
            ['路還〔長〕得很。', 'ㄔㄤˊ'],
            ['路〔長〕得很呢', 'ㄔㄤˊ'],
            ['醫院〔長〕椅', 'ㄔㄤˊ'],
            ['這塊〔地〕說好了', 'ㄉㄧˋ'],
            ['席〔地〕坐下', 'ㄉㄧˋ'],
            ['原〔地〕坐下', 'ㄉㄧˋ'],
            ['往往〔地〕處偏遠', 'ㄉㄧˋ'],
            ['雖然〔地〕大', 'ㄉㄧˋ'],
            ['我去會他一〔會〕', 'ㄏㄨㄟˋ'],
            ['這〔會〕兒童', 'ㄏㄨㄟˋ'],
            ['一〔會〕員', 'ㄏㄨㄟˋ'],
            ['兩〔個〕兒子', 'ㄍㄜˋ'],
            ['至今〔還〕記得', 'ㄏㄞˊ'],
            ['他〔還〕「哼」了一聲', 'ㄏㄞˊ'],
            ['我〔還〕……', 'ㄏㄞˊ'],
            ['他〔還〕了解我', 'ㄏㄞˊ'],
            ['獻給〔還〕在努力的人', 'ㄏㄞˊ'],
            ['比平常〔更〕黑', 'ㄍㄥˋ'],
            ['引起〔更〕大的風波', 'ㄍㄥˋ'],
            ['第一〔更〕重要', 'ㄍㄥˋ'],
            ['〔更〕鼓勵我', 'ㄍㄥˋ'],
            ['我〔倒〕覺得', 'ㄉㄠˋ'],
            ['他的病〔倒〕好了', 'ㄉㄠˋ'],
        ])('%s keeps %s, the reading of the table', (markedText, reading) => {
            expect(findMarkedReading(markedText)).toBe(reading);
        });

        it.each(MARKED_SENTENCES)('%s', (markedSentence) => {
            const sentence = markedSentence.replace(/〔[^〕]*〕/g, '');

            const syllables = applyRules(RULES_TEXT, sentence);

            let index = 0;
            const markedAgain = markedSentence.replace(/([^〔])(〔[^〕]*〕)?/gu, (_, char, reading) => {
                const syllable = syllables[index++];
                return reading ? `${char}〔${syllable}〕` : char;
            });
            expect(markedAgain).toBe(markedSentence);
        });
    });
});
