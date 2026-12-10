import { FootnoteContentDto } from '@src/features/footnote/data/data_transfer_objects/FootnoteContentDto';
import { readWireOf } from '../../../../support/WireJson';

/** `FootnoteContentDto` (`src/features/footnote/data/data_transfer_objects/FootnoteContentDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('FootnoteContentDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new FootnoteContentDto('#n1', 'note', true))).toEqual({ href: '#n1', text: 'note', isTargetOnPage: true });
    });
});
