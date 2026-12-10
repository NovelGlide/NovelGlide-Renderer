import { HighlightTappedDto } from '@src/features/highlight/data/data_transfer_objects/HighlightTappedDto';
import { readWireOf } from '../../../../support/WireJson';

/** `HighlightTappedDto` (`src/features/highlight/data/data_transfer_objects/HighlightTappedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('HighlightTappedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new HighlightTappedDto('h1'))).toEqual({ id: 'h1' });
    });
});
