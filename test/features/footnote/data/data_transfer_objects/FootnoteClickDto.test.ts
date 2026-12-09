import { FootnoteClickDto } from '@src/features/footnote/data/data_transfer_objects/FootnoteClickDto';
import { readWireOf } from '../../../../support/WireJson';

/** `FootnoteClickDto` (`src/features/footnote/data/data_transfer_objects/FootnoteClickDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('FootnoteClickDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new FootnoteClickDto('#n1'))).toEqual({ href: '#n1' });
    });
});
