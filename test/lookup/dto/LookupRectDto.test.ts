import { LookupRectDto } from '@src/lookup/dto/LookupRectDto';
import { readWireOf } from '../../support/WireJson';

/** `LookupRectDto` (`src/lookup/dto/LookupRectDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('LookupRectDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new LookupRectDto(1, 2, 3, 4))).toEqual({ x: 1, y: 2, width: 3, height: 4 });
    });
});
