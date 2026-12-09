import { ReadAloudTocDto } from '@src/features/read-aloud/data/data_transfer_objects/ReadAloudTocDto';
import { readWireOf } from '../../../../support/WireJson';

/** `ReadAloudTocDto` (`src/features/read-aloud/data/data_transfer_objects/ReadAloudTocDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('ReadAloudTocDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new ReadAloudTocDto({ 'a.xhtml': 'One' }))).toEqual({ sections: { 'a.xhtml': 'One' } });
    });
});
