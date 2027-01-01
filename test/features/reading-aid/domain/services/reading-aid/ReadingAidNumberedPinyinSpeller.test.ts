import * as fs from 'fs';

import { ReadingAidNumberedPinyinSpeller } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidNumberedPinyinSpeller';
import { resolveRepoPath } from '../../../../../support/RepoPath';

let speller: ReadingAidNumberedPinyinSpeller;

beforeEach(() => {
    speller = new ReadingAidNumberedPinyinSpeller();
});

describe('ReadingAidNumberedPinyinSpeller.spell', () => {
    it.each([
        // No initial, and the finals pinyin shortens after one.
        ['ㄧ', 'yi1'], ['ㄨˇ', 'wu3'], ['ㄩˊ', 'yu2'], ['ㄧㄡˇ', 'you3'], ['ㄌㄧㄡˊ', 'liu2'],
        ['ㄨㄟˋ', 'wei4'], ['ㄍㄨㄟ', 'gui1'], ['ㄨㄣˋ', 'wen4'], ['ㄔㄨㄣ', 'chun1'],
        ['ㄨㄥ', 'weng1'], ['ㄓㄨㄥˋ', 'zhong4'], ['ㄩㄥˋ', 'yong4'], ['ㄒㄩㄥˊ', 'xiong2'],
        ['ㄦˊ', 'er2'], ['ㄢ', 'an1'], ['ㄓㄤˇ', 'zhang3'], ['ㄐㄧㄚˋ', 'jia4'],
        // An initial that is a syllable by itself.
        ['ㄕ', 'shi1'], ['ㄗˋ', 'zi4'],
        // ü keeps its dots after ㄋ and ㄌ alone.
        ['ㄌㄩˋ', 'lü4'], ['ㄋㄩˇ', 'nü3'], ['ㄌㄩㄝˋ', 'lüe4'], ['ㄐㄩ', 'ju1'], ['ㄑㄩㄢˊ', 'quan2'], ['ㄩㄝˋ', 'yue4'],
        // The neutral tone, written before or after.
        ['˙ㄌㄜ', 'le5'], ['ㄌㄜ˙', 'le5'],
        // Tone-marked pinyin.
        ['zhǎng', 'zhang3'], ['lǜ', 'lü4'], ['Ér', 'er2'], ['mā', 'ma1'], ['gàn', 'gan4'],
    ])('%s is %s', (syllable, pinyin) => {
        expect(speller.spell(syllable)).toBe(pinyin);
    });

    it.each([
        '', 'ㄅ', 'ㄅㄩˋ', 'ㄅㄌ', 'ㄓㄤˇㄌㄠˇ', 'zhang', 'zhǎnglǎo', 'café', 'déjà', 'bcd', '﹅', '●', 'そら', '長', '˙',
    ])('%s is no syllable', (text) => {
        expect(speller.spell(text)).toBeNull();
    });

    it('spells no pinyin longer than a syllable can be', () => {
        expect(speller.spell('zhuāng')).toBe('zhuang1');
        expect(speller.spell('chiāong')).toBeNull();
    });

    it('spells what the 台灣 table stores, but for 崖, a sound a pinyin syllable list has no place for', () => {
        const unspelled = new Set<string>();
        const shape = /^[a-zü]{1,6}[1-5]$/;
        for (const line of fs.readFileSync(resolveRepoPath('test/fixtures/reading_map/taiwan_reading_map.txt'), 'utf8').split('\n')) {
            const [, readings = ''] = line.startsWith('#') ? [] : line.split('\t');
            for (const syllable of readings.split(' ').filter((each) => each !== '')) {
                if (!shape.test(speller.spell(syllable) ?? '')) {
                    unspelled.add(syllable);
                }
            }
        }

        expect([...unspelled].sort()).toEqual(['ㄧㄞˊ']);
    });
});
