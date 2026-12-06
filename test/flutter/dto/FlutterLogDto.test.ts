import { FlutterLogDto } from '@src/flutter/dto/FlutterLogDto';
import { readWireOf } from '../../support/WireJson';

/** `FlutterLogDto` (`src/flutter/dto/FlutterLogDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('FlutterLogDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new FlutterLogDto('hello'))).toEqual({ message: 'hello' });
    });
});
