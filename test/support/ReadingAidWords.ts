import { ReadingAidBookWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidBookWordEntity';
import { ReadingAidLookupLanguageEnum } from '@src/features/reading-aid/domain/entities/ReadingAidLookupLanguageEnum';
import { ReadingAidWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidWordEntity';

/** A Chinese word [surface] at [start] of its text, with nothing beside it and [fields] over the empty rest. */
export function buildLoneZhWord(
    start: number,
    surface: string,
    fields: Partial<Pick<ReadingAidWordEntity, 'readingPerChar' | 'standardForms' | 'interchangeForms'>> = {},
): ReadingAidWordEntity {
    const { readingPerChar = [], standardForms = [], interchangeForms = [] } = fields;
    return new ReadingAidWordEntity(
        ReadingAidLookupLanguageEnum.Zh,
        [new ReadingAidBookWordEntity(start, surface, standardForms)],
        0,
        surface,
        '',
        readingPerChar,
        [],
        standardForms,
        interchangeForms,
        [],
    );
}
