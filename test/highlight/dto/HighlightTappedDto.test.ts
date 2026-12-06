import { HighlightTappedDto } from '@src/highlight/dto/HighlightTappedDto';
import { readWireOf } from '../../support/WireJson';

/** `HighlightTappedDto` (`src/highlight/dto/HighlightTappedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('HighlightTappedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new HighlightTappedDto('h1'))).toEqual({ id: 'h1' });
    });
});
