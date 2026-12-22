import { ReadingPositionStateDto } from '@src/features/reading-position/data/data_transfer_objects/ReadingPositionStateDto';
import { readWireOf } from '../../../../support/WireJson';

/** `ReadingPositionStateDto` (`src/features/reading-position/data/data_transfer_objects/ReadingPositionStateDto.ts`): a class made with `new` and sent to Flutter as it is. */
describe('ReadingPositionStateDto as sent to Flutter', () => {
    it('is sent to Flutter as the message it expects', () => {
        expect(readWireOf(new ReadingPositionStateDto('epubcfi(/6/2)', 'Ch 1', 'c1', 2, 9, false, true, 1, false, 0.25, ['epubcfi(/6/2)', 'epubcfi(/6/4)'], true, false))).toEqual({ startCfi: 'epubcfi(/6/2)', breadcrumb: 'Ch 1', chapterIdentifier: 'c1', chapterCurrentPage: 2, chapterTotalPage: 9, atStart: false, atEnd: true, actualColumnCount: 1, canSpread: false, bookFraction: 0.25, pageCfis: ['epubcfi(/6/2)', 'epubcfi(/6/4)'], isFixedLayout: true, isRtl: false });
    });
});
