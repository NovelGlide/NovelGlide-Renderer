import { ReadingAidZhVariantTableEntity } from '@src/features/reading-aid/domain/entities/ReadingAidZhVariantTableEntity';
import { ReadingAidZhVariantMapper } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhVariantMapper';

describe('ReadingAidZhVariantMapper', () => {
    const mapper = new ReadingAidZhVariantMapper();

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('parseVariants', () => {
        it('reads one variant per line, with every standard character, and skips the header', () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
            const table = mapper.parseVariants('# header\n麽\t麼\n机\t几\t機\n');
            expect(table.standardCharsByVariant.get('麽')).toEqual(['麼']);
            expect(table.standardCharsByVariant.get('机')).toEqual(['几', '機']);
            expect(warn).not.toHaveBeenCalled();
        });

        it.each([['于', '於'], ['鈔', '抄']])(
            'adds %s → %s, which no file holds', (variant, standard) => {
                expect(mapper.parseVariants('').standardCharsByVariant.get(variant)).toEqual([standard]);
            },
        );

        it.each(['麽', '麽\t', '什麽\t麼', '麽\t什麼', '麽\t麼\t'])(
            'skips the malformed line %j with a warning and keeps the next one', (line) => {
                const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
                const table = mapper.parseVariants(`${line}\n儍\t傻\n`);
                expect(table.standardCharsByVariant.has('麽')).toBe(false);
                expect(table.standardCharsByVariant.get('儍')).toEqual(['傻']);
                expect(warn).toHaveBeenCalledTimes(1);
            },
        );
    });

    it('warns with the start of a malformed line only', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        mapper.parseVariants(`${'麽'.repeat(30)}\n`);
        expect(warn).toHaveBeenCalledWith(
            `[ReadingAidZhVariantMapper] malformed variant-map line skipped: ${'麽'.repeat(20)}`,
        );
    });

    it.each([['什', ['什']], ['麽', ['麽', '麼']], ['机', ['机', '几', '機']]])('%s can be spelled %j', (char, spellings) => {
        const variants = new ReadingAidZhVariantTableEntity(new Map([['麽', ['麼']], ['机', ['几', '機']]]));
        expect(mapper.listCharSpellings(variants, char)).toEqual(spellings);
    });

    it.each([['台', true], ['万', true], ['洒', true], ['坏', true], ['据', true], ['几', false], ['于', false], ['鈔', false]])(
        'standing alone, %s is read as its standard character: %s', (char, expected) => {
            expect(mapper.isReadAsStandard(char)).toBe(expected);
        },
    );

    it('only 鈔 alone also stands for another character', () => {
        expect(mapper.listInterchangeForms('鈔')).toEqual(['抄']);
        expect(mapper.listInterchangeForms('鈔票')).toStrictEqual([]);
        expect(mapper.listInterchangeForms('于')).toStrictEqual([]);
    });
});
