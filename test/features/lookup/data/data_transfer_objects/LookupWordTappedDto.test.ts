import { LookupWordTappedDto } from '@src/features/lookup/data/data_transfer_objects/LookupWordTappedDto';
import { LookupBookWordDto } from '@src/features/lookup/data/data_transfer_objects/LookupBookWordDto';
import { LookupInnerWordDto } from '@src/features/lookup/data/data_transfer_objects/LookupInnerWordDto';
import { LookupRectDto } from '@src/features/lookup/data/data_transfer_objects/LookupRectDto';
import { LookupSentenceDto } from '@src/features/lookup/data/data_transfer_objects/LookupSentenceDto';
import { ReadingAidFuriganaRunEntity } from '@src/features/reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import { readWireOf } from '../../../../support/WireJson';

/** `LookupWordTappedDto` (`src/features/lookup/data/data_transfer_objects/LookupWordTappedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('LookupWordTappedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new LookupWordTappedDto('前', 'epubcfi(/6/2)', 'ja', 'まえ', ['ま', 'え'], [new ReadingAidFuriganaRunEntity('前', 'ま')], new LookupRectDto(1, 2, 3, 4), '', [new LookupBookWordDto('なっ', ['なる'])], 0, null, [], [], []))).toEqual({ surface: '前', cfi: 'epubcfi(/6/2)', lang: 'ja', reading: 'まえ', readingPerChar: ['ま', 'え'], runs: [{ text: '前', reading: 'ま' }], rect: { x: 1, y: 2, width: 3, height: 4 }, compound: '', words: [{ text: 'なっ', forms: ['なる'] }], tappedIndex: 0, sentence: null, standardForms: [], interchangeForms: [], innerWords: [] });
    });

    it('carries an English word with its compound and the words around it', () => {
        expect(readWireOf(new LookupWordTappedDto('known', 'epubcfi(/6/4)', 'en', '', [], [], new LookupRectDto(1, 2, 3, 4), 'well-known', [new LookupBookWordDto('a', []), new LookupBookWordDto('known', [])], 1, new LookupSentenceDto('A well-known man.', 7, 5), [], [], []))).toEqual({ surface: 'known', cfi: 'epubcfi(/6/4)', lang: 'en', reading: '', readingPerChar: [], runs: [], rect: { x: 1, y: 2, width: 3, height: 4 }, compound: 'well-known', words: [{ text: 'a', forms: [] }, { text: 'known', forms: [] }], tappedIndex: 1, sentence: { text: 'A well-known man.', wordStart: 7, wordLength: 5 }, standardForms: [], interchangeForms: [], innerWords: [] });
    });

    it('carries the standard spellings of a Chinese word the characters it also stands for and its inner words', () => {
        expect(readWireOf(new LookupWordTappedDto('机', 'epubcfi(/6/2)', 'zh', '', [''], [], new LookupRectDto(1, 2, 3, 4), '', [new LookupBookWordDto('机', ['几', '機'])], 0, null, ['几', '機'], ['乙'], [new LookupInnerWordDto(1, '子', ['仔'], ['ㄗˇ'], [])])))
            .toMatchObject({ surface: '机', standardForms: ['几', '機'], interchangeForms: ['乙'], innerWords: [{ start: 1, text: '子', forms: ['仔'], readingPerChar: ['ㄗˇ'], interchangeForms: [] }] });
    });
});
