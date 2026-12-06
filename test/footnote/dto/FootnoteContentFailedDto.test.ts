import { FootnoteContentFailedDto } from '@src/footnote/dto/FootnoteContentFailedDto';
import { readWireOf } from '../../support/WireJson';

/** `FootnoteContentFailedDto` (`src/footnote/dto/FootnoteContentFailedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('FootnoteContentFailedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new FootnoteContentFailedDto('#n1'))).toEqual({ href: '#n1' });
    });
});
