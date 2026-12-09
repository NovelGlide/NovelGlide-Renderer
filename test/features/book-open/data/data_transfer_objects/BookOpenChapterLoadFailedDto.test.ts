import { BookOpenChapterLoadFailedDto } from '@src/features/book-open/data/data_transfer_objects/BookOpenChapterLoadFailedDto';
import { readWireOf } from '../../../../support/WireJson';

/** `BookOpenChapterLoadFailedDto` (`src/features/book-open/data/data_transfer_objects/BookOpenChapterLoadFailedDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('BookOpenChapterLoadFailedDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new BookOpenChapterLoadFailedDto('boom'))).toEqual({ cause: 'boom' });
    });
});
