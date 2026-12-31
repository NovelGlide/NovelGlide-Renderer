import { TextMarkHostRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkHostRepositoryImpl';
import { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';

import { FakeBooklessFoliateReaderRepository } from '../../../../support/FakeBooklessFoliateReaderRepository';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { createPlainReadingAidService } from '../../../../support/PlainReadingAidService';
import { buildTextMarkDrawingRepository, buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

/** `setMarkOutlineColor`: the colour every outline is drawn in, held on the outer page's root. */
describe('setMarkOutlineColor', () => {
    let channel: FakeFlutterChannelDataSource;

    beforeEach(() => {
        channel = new FakeFlutterChannelDataSource();
        new TextMarkService(
            new TextMarkHostRepositoryImpl(channel),
            new FakeBooklessFoliateReaderRepository() as never,
            createPlainReadingAidService(),
            buildTextMarkDrawingRepository(),
            buildTextMarkColorRepository(),
        );
    });

    afterEach(() => {
        document.documentElement.removeAttribute('style');
        jest.restoreAllMocks();
    });

    function readOutlineColor(): string {
        return document.documentElement.style.getPropertyValue('--reader-mark-outline-color');
    }

    it('writes the colour where the overlay reads it, and the next one in its place', () => {
        channel.receive('setMarkOutlineColor', 'rgb(1, 2, 3)');
        expect(readOutlineColor()).toBe('rgb(1, 2, 3)');

        channel.receive('setMarkOutlineColor', '#fff');
        expect(readOutlineColor()).toBe('#fff');
    });

    it('setPageColor gives the page colour and leaves the outline colour as it was', () => {
        const onPageColor = jest.fn();
        const other = new FakeFlutterChannelDataSource();
        new TextMarkHostRepositoryImpl(other).listenPageColor(onPageColor);

        other.receive('setPageColor', 'rgb(1, 2, 3)');

        expect(onPageColor.mock.calls).toEqual([['rgb(1, 2, 3)']]);
        expect(readOutlineColor()).toBe('');
    });

    it.each([undefined, '', 3])('%p is warned of and changes nothing', (payload) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

        channel.receive('setMarkOutlineColor', payload);

        expect(warn).toHaveBeenCalledWith('setMarkOutlineColor: malformed payload');
        expect(readOutlineColor()).toBe('');
    });
});
