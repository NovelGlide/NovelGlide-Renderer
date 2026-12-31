import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';
import { PageNumberHostRepositoryImpl } from '@src/features/page-number/data/repositories/PageNumberHostRepositoryImpl';
import { PageNumberPlaceEntity } from '@src/features/page-number/domain/entities/PageNumberPlaceEntity';
import type { PageNumberMarginRepository } from '@src/features/page-number/domain/repositories/PageNumberMarginRepository';
import { PageNumberService } from '@src/features/page-number/domain/services/PageNumberService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';

describe('PageNumberService', () => {
    let channel: FakeFlutterChannelDataSource;
    let margin: jest.Mocked<PageNumberMarginRepository>;
    let service: PageNumberService;

    beforeEach(() => {
        channel = new FakeFlutterChannelDataSource();
        margin = {
            readPlace: jest.fn(), writeNumbers: jest.fn(), writeColor: jest.fn(), writeFontSize: jest.fn(),
        };
        service = new PageNumberService(new PageNumberHostRepositoryImpl(channel as never), margin);
    });

    it('registers setPageNumberFontSize, and no other route', () => {
        expect(channel.registerMock.mock.calls.map(([route]) => route)).toEqual(['setPageNumberFontSize']);
    });

    it('numbers the page a view landed on', () => {
        margin.readPlace.mockReturnValue(new PageNumberPlaceEntity(2, 5, 2, false, false));

        service.onPageLanded(document);

        expect(margin.readPlace).toHaveBeenCalledWith(document);
        expect(margin.writeNumbers.mock.calls).toEqual([[document, [3, 4]]]);
    });

    it('numbers nothing under a view that shows no pages', () => {
        margin.readPlace.mockReturnValue(null);

        service.onPageLanded(document);

        expect(margin.writeNumbers).not.toHaveBeenCalled();
    });

    it('shows the numbers paler than the text', () => {
        service.recolorNumbers(
            document,
            new SharedCssColorEntity('rgb(0, 0, 0)'),
            new SharedCssColorEntity('rgb(255, 255, 255)'),
        );

        expect(margin.writeColor.mock.calls).toEqual([
            [document, expect.objectContaining({ value: 'rgb(102, 102, 102)' })],
        ]);
    });

    it('applies the size Flutter sends', () => {
        channel.receive('setPageNumberFontSize', 15.6);

        expect(margin.writeFontSize.mock.calls).toEqual([[15.6]]);
    });

    it.each([0, -1])('a size of %d is no size', (fontSize) => {
        channel.receive('setPageNumberFontSize', fontSize);

        expect(margin.writeFontSize).not.toHaveBeenCalled();
    });

    it.each([['12'], [null], [{ fontSize: 12 }], [Number.NaN]])('a malformed %p is warned of and dropped', (payload) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        channel.receive('setPageNumberFontSize', payload);

        expect(margin.writeFontSize).not.toHaveBeenCalled();
        expect(warn.mock.calls).toEqual([['setPageNumberFontSize: malformed payload']]);
        warn.mockRestore();
    });
});
