import { FlutterLogDto } from '@src/core/flutter/data/data_transfer_objects/FlutterLogDto';
import { readWireOf } from '../../../../support/WireJson';

/** `FlutterLogDto` (`src/core/flutter/data/data_transfer_objects/FlutterLogDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('FlutterLogDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new FlutterLogDto('hello'))).toEqual({ message: 'hello' });
    });
});
