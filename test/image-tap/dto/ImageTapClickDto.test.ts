import { ImageTapClickDto } from '@src/image-tap/dto/ImageTapClickDto';
import { readWireOf } from '../../support/WireJson';

/** `ImageTapClickDto` (`src/image-tap/dto/ImageTapClickDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('ImageTapClickDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new ImageTapClickDto('a.png'))).toEqual({ src: 'a.png' });
    });
});
