import type { WideContentTapListener } from '@src/features/wide-content/domain/repositories/WideContentTapListener';
import { WideContentKindEnum } from '@src/features/wide-content/domain/entities/WideContentKindEnum';
import { WideContentPointerEntity } from '@src/features/wide-content/domain/entities/WideContentPointerEntity';
import { WideContentReleaseEntity } from '@src/features/wide-content/domain/entities/WideContentReleaseEntity';
import { WideContentTapService } from '@src/features/wide-content/domain/services/WideContentTapService';
import { FakeWideContentDocumentRepository, FakeWideTable } from '../../../../support/FakeWideContentDocumentRepository';

/**
 * `WideContentTapService`: which gestures on a table open it on a page of its
 * own in the host. A tap on one the page had to shrink does.
 *
 * Techniques: decision table (what the release says), boundary value (the slop
 * and the hold limit), state transition (down, second finger, cancel, up).
 */
describe('WideContentTapService', () => {
    const sendWideContentClick = jest.fn<void, [WideContentKindEnum, string]>();
    let table: FakeWideTable;
    let repository: FakeWideContentDocumentRepository;
    const hasReadingAt = jest.fn<boolean, [Document, number, number]>();
    let service: WideContentTapService;

    function buildPointer(x: number, y: number, time: number, id = 1, isPrimary = true): WideContentPointerEntity {
        return new WideContentPointerEntity(id, isPrimary, x, y, time);
    }

    /** Lets go of the table at [pointer]; whether the tap was taken. */
    function release(pointer: WideContentPointerEntity, isTakenByElement = false, isTextSelected = false, isBeside = false): boolean {
        return service.onContentPointerUp(
            new WideContentReleaseEntity(document, pointer, table.element, isTakenByElement, isTextSelected, isBeside),
        );
    }

    async function settleAsync(): Promise<void> {
        await new Promise((resolve) => { setTimeout(resolve, 0); });
    }

    beforeEach(() => {
        sendWideContentClick.mockClear();
        hasReadingAt.mockReset().mockReturnValue(false);
        table = new FakeWideTable(200);
        table.ratio = 0.5;
        repository = new FakeWideContentDocumentRepository([table]);
        repository.readMarkupAsync.mockResolvedValue('<table></table>');
        service = new WideContentTapService(repository, { listenOpenLabels: jest.fn(), sendWideContentClick }, { hasReadingAt } as never);
    });

    afterEach(() => jest.restoreAllMocks());

    it('opens what a screen reader presses the badge of', async () => {
        service.onBadgePressed(table.element);
        await settleAsync();

        expect(sendWideContentClick.mock.calls).toEqual([['table', '<table></table>']]);
    });

    it.each([
        ['right after', 500, 1],
        ['a little later', 501, 2],
    ])('a press %s a tap that opened the same content', async (_name, delay, count) => {
        const now = jest.spyOn(performance, 'now').mockReturnValue(1000);
        service.onContentPointerDown(buildPointer(10, 10, 1000));
        release(buildPointer(10, 10, 1050));
        now.mockReturnValue(1000 + delay);
        service.onBadgePressed(table.element);
        await settleAsync();

        expect(sendWideContentClick).toHaveBeenCalledTimes(count);
    });

    it('a press right after a tap that opened something else, or nothing, opens its own', async () => {
        const other = new FakeWideTable(200);
        repository.tables.push(other);
        service.onContentPointerDown(buildPointer(10, 10, 1000));
        release(buildPointer(10, 10, 1050));
        service.onBadgePressed(other.element);
        await settleAsync();
        expect(sendWideContentClick).toHaveBeenCalledTimes(2);

        service.onContentPointerDown(buildPointer(10, 10, 1000));
        release(buildPointer(10, 10, 1050), true);
        service.onBadgePressed(other.element);
        await settleAsync();
        expect(sendWideContentClick).toHaveBeenCalledTimes(3);
    });

    it.each([
        ['beside the content opens nothing', true, false],
        ['on the content or its badge opens it', false, true],
    ])('a tap on a reading %s', (_name, isBeside, isTaken) => {
        hasReadingAt.mockReturnValue(true);
        service.onContentPointerDown(buildPointer(10, 12, 1000));

        expect(release(buildPointer(10, 12, 1050), false, false, isBeside)).toBe(isTaken);
        expect(hasReadingAt.mock.calls).toEqual(isBeside ? [[document, 10, 12]] : []);
    });

    it('a tap beside the content on no reading opens it', () => {
        service.onContentPointerDown(buildPointer(10, 10, 1000));

        expect(release(buildPointer(10, 10, 1050), false, false, true)).toBe(true);
    });

    it('listens to a section document once, however often it is handed over', () => {
        const listener: WideContentTapListener = service;

        service.attachToDoc(document);
        service.attachToDoc(document);

        expect(repository.listenTaps.mock.calls).toEqual([[document, listener]]);
    });

    it('a tap sends the table to the host', async () => {
        service.onContentPointerDown(buildPointer(10, 10, 1000));

        expect(release(buildPointer(10, 10, 1050))).toBe(true);
        await settleAsync();

        expect(repository.readMarkupAsync.mock.calls).toEqual([[table.element]]);
        expect(sendWideContentClick.mock.calls).toEqual([['table', '<table></table>']]);
    });

    it('says which kind of content it sends', async () => {
        table.kind = WideContentKindEnum.Formula;
        service.onContentPointerDown(buildPointer(10, 10, 1000));

        release(buildPointer(10, 10, 1050));
        await settleAsync();

        expect(sendWideContentClick.mock.calls).toEqual([['formula', '<table></table>']]);
    });

    it('a table that can not be written as HTML opens nothing, silently', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        repository.readMarkupAsync.mockResolvedValue(null);
        service.onContentPointerDown(buildPointer(10, 10, 1000));

        expect(release(buildPointer(10, 10, 1050))).toBe(true);
        await settleAsync();

        expect(sendWideContentClick).not.toHaveBeenCalled();
        expect(warn).not.toHaveBeenCalled();
    });

    it('a table whose reading fails is logged and opens nothing', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        repository.readMarkupAsync.mockRejectedValue(new Error('gone'));
        service.onContentPointerDown(buildPointer(10, 10, 1000));

        release(buildPointer(10, 10, 1050));
        await settleAsync();

        expect(sendWideContentClick).not.toHaveBeenCalled();
        expect(warn.mock.calls).toEqual([['[WideContent] the tapped content could not be read: Error: gone']]);
    });

    it('a table at its own size opens nothing: it reads well where it is', () => {
        table.ratio = 1;
        service.onContentPointerDown(buildPointer(10, 10, 1000));

        expect(release(buildPointer(10, 10, 1050))).toBe(false);
    });

    it.each([
        ['on a link', true, false],
        ['that ends a selection', false, true],
    ])('a tap %s is not taken', (_name, isTakenByElement, isTextSelected) => {
        service.onContentPointerDown(buildPointer(10, 10, 1000));

        expect(release(buildPointer(10, 10, 1050), isTakenByElement, isTextSelected)).toBe(false);
    });

    it.each([
        ['moved 10 px', buildPointer(16, 18, 1050), true],
        ['moved a little more', buildPointer(16, 18.1, 1050), false],
        ['held for 500 ms', buildPointer(10, 10, 1500), true],
        ['held longer', buildPointer(10, 10, 1501), false],
        ['of another finger', buildPointer(10, 10, 1050, 2), false],
    ])('a release %s', (_name, pointer, isTaken) => {
        service.onContentPointerDown(buildPointer(10, 10, 1000));

        expect(release(pointer)).toBe(isTaken);
    });

    it('a second finger ends the tap of the first', () => {
        service.onContentPointerDown(buildPointer(10, 10, 1000));
        service.onContentPointerDown(buildPointer(50, 50, 1010, 2, false));

        expect(release(buildPointer(10, 10, 1050))).toBe(false);
    });

    it('a cancelled touch is no tap', () => {
        service.onContentPointerDown(buildPointer(10, 10, 1000));
        service.onContentPointerCancel();

        expect(release(buildPointer(10, 10, 1050))).toBe(false);
    });

    it('one finger down makes one tap', () => {
        service.onContentPointerDown(buildPointer(10, 10, 1000));
        release(buildPointer(10, 10, 1050));

        expect(release(buildPointer(10, 10, 1060))).toBe(false);
    });
});
