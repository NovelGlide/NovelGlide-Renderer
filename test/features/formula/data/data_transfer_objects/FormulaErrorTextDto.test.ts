import { FormulaErrorTextDto } from '@src/features/formula/data/data_transfer_objects/FormulaErrorTextDto';

describe('FormulaErrorTextDto.parse', () => {
    it('keeps the text', () => {
        expect(FormulaErrorTextDto.parse('無法顯示方程式')?.text).toBe('無法顯示方程式');
    });

    it.each([[''], [null], [undefined], [3], [{ text: 'x' }]])('%p is malformed', (data) => {
        expect(FormulaErrorTextDto.parse(data)).toBeNull();
    });
});
