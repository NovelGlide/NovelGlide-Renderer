import { ReadAloudTocEntity } from '@src/features/read-aloud/domain/entities/ReadAloudTocEntity';
import { readWireOf } from '../../../../support/WireJson';

/** `ReadAloudTocEntity` (`src/features/read-aloud/domain/entities/ReadAloudTocEntity.ts`): a class made with `new` and sent to Flutter as it is. */
describe('ReadAloudTocEntity as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new ReadAloudTocEntity({ 'a.xhtml': 'One' }))).toEqual({ sections: { 'a.xhtml': 'One' } });
    });
});
