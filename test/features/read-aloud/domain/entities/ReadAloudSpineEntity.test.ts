import { ReadAloudSpineEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSpineEntity';
import { ReadAloudSpineSectionEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSpineSectionEntity';
import { readWireOf } from '../../../../support/WireJson';

/**
 * `ReadAloudSpineEntity` (`src/features/read-aloud/domain/entities/ReadAloudSpineEntity.ts`): the
 * `readAloudSpine` reply, every spine section with whether it is linear, key
 * for key as Dart reads it.
 */

describe('ReadAloudSpineEntity as sent to Flutter', () => {
    it('writes exactly the wire object, each section a plain object', () => {
        const message = new ReadAloudSpineEntity([
            new ReadAloudSpineSectionEntity('OPS/ch1.xhtml', true),
            new ReadAloudSpineSectionEntity('OPS/notes.xhtml', false),
        ]);

        expect(readWireOf(message)).toStrictEqual({
            sections: [
                { href: 'OPS/ch1.xhtml', isLinear: true },
                { href: 'OPS/notes.xhtml', isLinear: false },
            ],
        });
    });

    it('writes an empty spine as an empty list', () => {
        expect(readWireOf(new ReadAloudSpineEntity([]))).toStrictEqual({ sections: [] });
    });
});
