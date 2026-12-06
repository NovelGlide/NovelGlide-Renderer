import { LookupWordTappedDto } from '@src/lookup/dto/LookupWordTappedDto';
import { LookupRectDto } from '@src/lookup/dto/LookupRectDto';
import { ReadingAidFuriganaRunEntity } from '@src/reading-aid/entities/ReadingAidFuriganaRunEntity';
import { readWireOf } from '../../support/WireJson';

/** `LookupWordTappedDto` (`src/lookup/dto/LookupWordTappedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('LookupWordTappedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new LookupWordTappedDto('前', 'epubcfi(/6/2)', 'ja', 'まえ', ['ま', 'え'], [new ReadingAidFuriganaRunEntity('前', 'ま')], new LookupRectDto(1, 2, 3, 4)))).toEqual({ surface: '前', cfi: 'epubcfi(/6/2)', lang: 'ja', reading: 'まえ', readingPerChar: ['ま', 'え'], runs: [{ text: '前', reading: 'ま' }], rect: { x: 1, y: 2, width: 3, height: 4 } });
    });
});
