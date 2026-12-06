import { FootnoteContentDto } from '@src/footnote/dto/FootnoteContentDto';
import { readWireOf } from '../../support/WireJson';

/** `FootnoteContentDto` (`src/footnote/dto/FootnoteContentDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('FootnoteContentDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new FootnoteContentDto('#n1', 'note', true))).toEqual({ href: '#n1', text: 'note', isTargetOnPage: true });
    });
});
