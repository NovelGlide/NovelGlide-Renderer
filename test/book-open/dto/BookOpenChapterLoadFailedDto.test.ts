import { BookOpenChapterLoadFailedDto } from '@src/book-open/dto/BookOpenChapterLoadFailedDto';
import { readWireOf } from '../../support/WireJson';

/** `BookOpenChapterLoadFailedDto` (`src/book-open/dto/BookOpenChapterLoadFailedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('BookOpenChapterLoadFailedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new BookOpenChapterLoadFailedDto('boom'))).toEqual({ cause: 'boom' });
    });
});
