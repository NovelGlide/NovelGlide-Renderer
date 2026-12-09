import { ReadingAidSettingsDto } from '@src/features/reading-aid/data/data_transfer_objects/ReadingAidSettingsDto';
import { ReadingAidLanguageEnum } from '@src/features/reading-aid/domain/entities/ReadingAidLanguageEnum';
import { ReadingAidNotationEnum } from '@src/features/reading-aid/domain/entities/ReadingAidNotationEnum';

/** `ReadingAidSettingsDto` (`src/features/reading-aid/data/data_transfer_objects/ReadingAidSettingsDto.ts`): the `setReadingAid` message Dart sends. */
describe('ReadingAidSettingsDto.parse', () => {
    it('reads a full payload', () => {
        const dto = ReadingAidSettingsDto.parse({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'japanese', toneSandhi: false });

        expect(dto).toBeInstanceOf(ReadingAidSettingsDto);
        expect(dto.isEnabled).toBe(true);
        expect(dto.zhReadingMode).toBe(ReadingAidNotationEnum.Zhuyin);
        expect(dto.language).toBe(ReadingAidLanguageEnum.Japanese);
        expect(dto.isToneSandhiOn).toBe(false);
    });

    it.each([['undefined', undefined], ['null', null], ['an empty object', {}], ['a string', 'x']])('reads %s as off, Pinyin, Auto and tone sandhi on', (_label, payload) => {
        const dto = ReadingAidSettingsDto.parse(payload);

        expect(dto.isEnabled).toBe(false);
        expect(dto.zhReadingMode).toBe(ReadingAidNotationEnum.Pinyin);
        expect(dto.language).toBe(ReadingAidLanguageEnum.Auto);
        expect(dto.isToneSandhiOn).toBe(true);
    });

    it('turns the aid on only for exactly true', () => {
        expect(ReadingAidSettingsDto.parse({ enabled: 'true' }).isEnabled).toBe(false);
        expect(ReadingAidSettingsDto.parse({ enabled: 1 }).isEnabled).toBe(false);
        expect(ReadingAidSettingsDto.parse({ enabled: true }).isEnabled).toBe(true);
    });

    it('takes the Chinese override and treats any other language as Auto', () => {
        expect(ReadingAidSettingsDto.parse({ language: 'chinese' }).language).toBe(ReadingAidLanguageEnum.Chinese);
        expect(ReadingAidSettingsDto.parse({ language: 'korean' }).language).toBe(ReadingAidLanguageEnum.Auto);
    });
});
