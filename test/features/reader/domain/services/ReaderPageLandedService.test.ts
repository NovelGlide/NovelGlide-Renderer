import { ReaderPageLandedService } from '@src/features/reader/domain/services/ReaderPageLandedService';

describe('ReaderPageLandedService', () => {
    it('numbers the page before a screen reader is told of it', () => {
        const heard: unknown[] = [];
        const service = new ReaderPageLandedService(
            { numberPage: (doc: Document) => heard.push(['number', doc]) } as never,
            { sendPages: () => heard.push('screen reader') } as never,
        );

        service.onPageLanded(document);

        expect(heard).toEqual([['number', document], 'screen reader']);
    });
});
