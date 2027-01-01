import type { FoliateReaderRepository } from '@src/core/foliate/domain/repositories/FoliateReaderRepository';
import { ScreenReaderPageEntity } from '@src/features/screen-reader/domain/entities/ScreenReaderPageEntity';
import { ScreenReaderPieceEntity } from '@src/features/screen-reader/domain/entities/ScreenReaderPieceEntity';
import { ScreenReaderPieceKindEnum } from '@src/features/screen-reader/domain/entities/ScreenReaderPieceKindEnum';
import type { ScreenReaderDocumentRepository } from '@src/features/screen-reader/domain/repositories/ScreenReaderDocumentRepository';
import type { ScreenReaderHostRepository } from '@src/features/screen-reader/domain/repositories/ScreenReaderHostRepository';
import { ScreenReaderService } from '@src/features/screen-reader/domain/services/ScreenReaderService';

/** Techniques: state transitions over on / off, waiting and settling. */
describe('ScreenReaderService', () => {
    const piece = new ScreenReaderPieceEntity('k', ScreenReaderPieceKindEnum.Link, 'a', '', 0, 0, 0, 1, 1, null);
    const page = new ScreenReaderPageEntity(0, 1, 2, [piece]);
    let host: jest.Mocked<ScreenReaderHostRepository>;
    let documents: jest.Mocked<ScreenReaderDocumentRepository>;
    let reader: { isLayoutSettling: boolean; readNearbyPagesAsync: jest.Mock };
    let service: ScreenReaderService;

    beforeEach(() => {
        host = { listenScreenReaderOn: jest.fn(), listenPiecePress: jest.fn(), sendPages: jest.fn() };
        documents = { readPage: jest.fn(() => page), press: jest.fn() };
        reader = { isLayoutSettling: false, readNearbyPagesAsync: jest.fn(async () => [{}]) };
        service = new ScreenReaderService(host, documents, reader as unknown as FoliateReaderRepository);
    });

    afterEach(() => jest.restoreAllMocks());

    async function settleAsync(): Promise<void> {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }

    function setOn(isOn: boolean): void {
        host.listenScreenReaderOn.mock.calls[0][0](isOn);
    }

    function press(key: string): void {
        host.listenPiecePress.mock.calls[0][0](key);
    }

    it('reads nothing of the book until a screen reader is on', async () => {
        service.sendPages();
        await settleAsync();

        expect(reader.readNearbyPagesAsync).not.toHaveBeenCalled();
    });

    it('sends the pages at once when one is turned on, then at each change', async () => {
        setOn(true);
        await settleAsync();
        service.sendPages();
        await settleAsync();

        expect(host.sendPages.mock.calls).toEqual([[[page]], [[page]]]);
    });

    it('changes while the pages are waited for are one', async () => {
        setOn(true);
        service.sendPages();
        service.sendPages();
        await settleAsync();

        expect(host.sendPages).toHaveBeenCalledTimes(1);
    });

    it('waits for a layout to settle', async () => {
        reader.isLayoutSettling = true;
        setOn(true);
        await settleAsync();
        expect(host.sendPages).not.toHaveBeenCalled();

        reader.isLayoutSettling = false;
        service.sendPages();
        await settleAsync();
        expect(host.sendPages).toHaveBeenCalledTimes(1);
    });

    it('sends nothing when no page is in view, nor when turned off meanwhile', async () => {
        reader.readNearbyPagesAsync.mockResolvedValueOnce([]);
        setOn(true);
        await settleAsync();
        service.sendPages();
        setOn(false);
        await settleAsync();

        expect(host.sendPages).not.toHaveBeenCalled();
    });

    it('a failure is logged, and the next change is sent', async () => {
        const failure = new Error('gone');
        const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        reader.readNearbyPagesAsync.mockRejectedValueOnce(failure);
        setOn(true);
        await settleAsync();
        service.sendPages();
        await settleAsync();

        expect(error.mock.calls).toEqual([['[ScreenReader] the pages could not be read', failure]]);
        expect(host.sendPages).toHaveBeenCalledTimes(1);
    });

    it('presses the piece last sent under that key, and none it doesn\'t know or has dropped', async () => {
        setOn(true);
        await settleAsync();
        press('k');
        press('other');
        setOn(false);
        press('k');

        expect(documents.press.mock.calls).toEqual([[piece]]);
    });
});
