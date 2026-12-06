import { ReadAloudSpineDto } from '@src/read-aloud/dto/ReadAloudSpineDto';
import { ReadAloudSpineSectionDto } from '@src/read-aloud/dto/ReadAloudSpineSectionDto';
import { readWireOf } from '../../support/WireJson';

/**
 * `ReadAloudSpineDto` (`src/read-aloud/dto/ReadAloudSpineDto.ts`): the
 * `readAloudSpine` reply, every spine section with whether it is linear, key
 * for key as Dart reads it.
 */

describe('ReadAloudSpineDto as sent to Flutter', () => {
    it('writes exactly the wire object, each section a plain object', () => {
        const message = new ReadAloudSpineDto([
            new ReadAloudSpineSectionDto('OPS/ch1.xhtml', true),
            new ReadAloudSpineSectionDto('OPS/notes.xhtml', false),
        ]);

        expect(readWireOf(message)).toStrictEqual({
            sections: [
                { href: 'OPS/ch1.xhtml', isLinear: true },
                { href: 'OPS/notes.xhtml', isLinear: false },
            ],
        });
    });

    it('writes an empty spine as an empty list', () => {
        expect(readWireOf(new ReadAloudSpineDto([]))).toStrictEqual({ sections: [] });
    });
});
