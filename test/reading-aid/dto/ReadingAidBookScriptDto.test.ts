import { ReadingAidBookScriptDto } from '@src/reading-aid/dto/ReadingAidBookScriptDto';
import { readWireOf } from '../../support/WireJson';

/** `ReadingAidBookScriptDto` (`src/reading-aid/dto/ReadingAidBookScriptDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('ReadingAidBookScriptDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new ReadingAidBookScriptDto('han'))).toEqual({ script: 'han' });
    });
});
