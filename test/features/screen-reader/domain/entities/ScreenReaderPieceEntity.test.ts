import { ScreenReaderPieceEntity } from '@src/features/screen-reader/domain/entities/ScreenReaderPieceEntity';
import { ScreenReaderPieceKindEnum } from '@src/features/screen-reader/domain/entities/ScreenReaderPieceKindEnum';

/** Technique: equivalence partitioning over what two pieces share. */
describe('ScreenReaderPieceEntity', () => {
    const { Text, Heading, Formula } = ScreenReaderPieceKindEnum;

    function buildPiece(kind: ScreenReaderPieceKindEnum, text: string, language: string = '', left: number = 0): ScreenReaderPieceEntity {
        return new ScreenReaderPieceEntity('k', kind, text, language, 0, left, 0, left + 10, 10, null);
    }

    it.each([
        { first: Text, second: Text, isContinued: true },
        { first: Text, second: Heading, isContinued: false },
        { first: Formula, second: Formula, isContinued: false },
    ])('is read on with the next only as running text of one kind: $first, $second', ({ first, second, isContinued }) => {
        expect(buildPiece(first, 'a').isContinuedBy(buildPiece(second, 'b'))).toBe(isContinued);
    });

    it('two parts as long as each other are read in the first one\'s language', () => {
        expect(buildPiece(Text, 'a', 'ja').join(buildPiece(Text, 'b', 'en')).language).toBe('ja');
    });

    it('is as wide as its two parts, whichever is to the left', () => {
        const [near, far] = [0, 50].map((left) => buildPiece(Text, 'a', '', left));

        for (const { left, right } of [near.join(far), far.join(near)]) {
            expect([left, right]).toEqual([0, 60]);
        }
    });
});
