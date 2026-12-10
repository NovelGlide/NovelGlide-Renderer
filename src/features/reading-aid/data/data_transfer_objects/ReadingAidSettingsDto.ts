import { ReadingAidLanguageEnum } from '../../domain/entities/ReadingAidLanguageEnum';
import { ReadingAidNotationEnum } from '../../domain/entities/ReadingAidNotationEnum';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `setReadingAid {enabled, zhReadingMode, language, toneSandhi}`: whether the
 * aid is on and how it annotates.
 *
 * [zhReadingMode] is the consumer's zh reading mode, never `auto`: `'taiwanZhuyin'`
 * is `Zhuyin`, any other value `Pinyin`. [language] is the per-book override,
 * `Auto` for any value but `'japanese'` and `'chinese'`. [isToneSandhiOn] is
 * on unless `toneSandhi` is false.
 */
export class ReadingAidSettingsDto {
    constructor(
        readonly isEnabled: boolean,
        readonly zhReadingMode: ReadingAidNotationEnum,
        readonly language: ReadingAidLanguageEnum,
        readonly isToneSandhiOn: boolean,
    ) {}

    static parse(data: unknown): ReadingAidSettingsDto {
        const payload = new FlutterPayloadDto(data);
        const zhReadingMode = payload.readNonEmptyStringAt('zhReadingMode');
        const language = payload.readNonEmptyStringAt('language');
        return new ReadingAidSettingsDto(
            payload.isTrueAt('enabled'),
            zhReadingMode === ReadingAidNotationEnum.Zhuyin
                ? ReadingAidNotationEnum.Zhuyin
                : ReadingAidNotationEnum.Pinyin,
            ReadingAidSettingsDto._parseLanguage(language),
            !payload.isFalseAt('toneSandhi'),
        );
    }

    private static _parseLanguage(language: string | null): ReadingAidLanguageEnum {
        if (language === ReadingAidLanguageEnum.Japanese) {
            return ReadingAidLanguageEnum.Japanese;
        }
        return language === ReadingAidLanguageEnum.Chinese
            ? ReadingAidLanguageEnum.Chinese
            : ReadingAidLanguageEnum.Auto;
    }
}
