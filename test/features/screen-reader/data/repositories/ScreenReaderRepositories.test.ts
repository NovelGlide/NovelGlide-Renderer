import { FoliateNearbyPageEntity } from '@src/core/foliate/domain/entities/FoliateNearbyPageEntity';
import { FoliatePageDocumentEntity } from '@src/core/foliate/domain/entities/FoliatePageDocumentEntity';
import { ScreenReaderDocumentRepositoryImpl } from '@src/features/screen-reader/data/repositories/ScreenReaderDocumentRepositoryImpl';
import { ScreenReaderHostRepositoryImpl } from '@src/features/screen-reader/data/repositories/ScreenReaderHostRepositoryImpl';
import { ScreenReaderPageEntity } from '@src/features/screen-reader/domain/entities/ScreenReaderPageEntity';
import { ScreenReaderPieceEntity } from '@src/features/screen-reader/domain/entities/ScreenReaderPieceEntity';
import { ScreenReaderPieceKindEnum } from '@src/features/screen-reader/domain/entities/ScreenReaderPieceKindEnum';
import { readBridgeCodesOf } from '../../../../support/BridgeCodes';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';

function buildPiece(kind: ScreenReaderPieceKindEnum, target: Element | null = null): ScreenReaderPieceEntity {
    return new ScreenReaderPieceEntity('1:0/1:0', kind, 'a', 'ja', 0, 10, 20, 40, 60, target);
}

/** jsdom has no `PointerEvent`. */
class FakePointerEvent extends MouseEvent {
    readonly isPrimary: boolean;

    constructor(type: string, options: PointerEventInit) {
        super(type, options);
        this.isPrimary = options.isPrimary ?? false;
    }
}

describe('ScreenReaderHostRepositoryImpl', () => {
    let channel: FakeFlutterChannelDataSource;
    let repository: ScreenReaderHostRepositoryImpl;

    beforeEach(() => {
        channel = new FakeFlutterChannelDataSource();
        repository = new ScreenReaderHostRepositoryImpl(channel);
    });

    it('sends every kind of piece under the code the host knows it by', () => {
        const kinds = Object.values(ScreenReaderPieceKindEnum);

        repository.sendPages([new ScreenReaderPageEntity(-1, 1, 2, kinds.map((kind) => buildPiece(kind)))]);

        expect(kinds).toEqual(readBridgeCodesOf('ScreenReaderPieceKind').sent);
        expect(channel.sendMock.mock.calls).toEqual([['screenReaderPages', {
            pages: [{
                offset: -1,
                sectionIndex: 1,
                page: 2,
                pieces: kinds.map((kind) => ({
                    key: '1:0/1:0', kind, text: 'a', language: 'ja', left: 10, top: 20, width: 30, height: 40,
                })),
            }],
        }]]);
    });

    it('says whether a screen reader is on; anything but true is off', () => {
        const onChanged = jest.fn();
        repository.listenScreenReaderOn(onChanged);

        [{ isOn: true }, { isOn: false }, {}, null].forEach((data) => channel.receive('setScreenReaderOn', data));

        expect(onChanged.mock.calls).toEqual([[true], [false], [false], [false]]);
    });

    it('hands on the key of a piece pressed, and drops a message without one', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const onPressed = jest.fn();
        repository.listenPiecePress(onPressed);

        [{ key: 'k' }, { key: '' }, {}].forEach((data) => channel.receive('pressScreenReaderPiece', data));

        expect(onPressed.mock.calls).toEqual([['k']]);
        expect(warn).toHaveBeenCalledTimes(2);
        warn.mockRestore();
    });
});

describe('ScreenReaderDocumentRepositoryImpl', () => {
    const findBadges = jest.fn(() => new Map());
    const cutPage = jest.fn(() => [buildPiece(ScreenReaderPieceKindEnum.Text)]);
    const repository = new ScreenReaderDocumentRepositoryImpl({ cutPage } as never, { findBadges } as never);

    beforeAll(() => {
        Object.assign(window, { PointerEvent: FakePointerEvent });
    });

    afterAll(() => {
        Reflect.deleteProperty(window, 'PointerEvent');
    });

    afterEach(() => {
        document.body.replaceChildren();
        jest.clearAllMocks();
    });

    /** Every event of a tap [target] and the page hear, in order. */
    function press(kind: ScreenReaderPieceKindEnum, target: Element | null): string[] {
        const heard: string[] = [];
        for (const type of ['pointerdown', 'pointerup', 'click']) {
            document.body.addEventListener(type, (event) => {
                const { clientX, clientY } = event as MouseEvent;
                heard.push(`${type} ${(event.target as Element).localName} ${clientX} ${clientY}`);
                // A listener of the book's own may take the tap.
                expect(event.cancelable).toBe(true);
            }, { once: true });
        }
        repository.press(buildPiece(kind, target));
        return heard;
    }

    function find(html: string, selector: string): Element {
        document.body.innerHTML = html;
        const element = document.querySelector(selector)!;
        element.getBoundingClientRect = () => new DOMRect(10, 30, 20, 20);
        return element;
    }

    it('reads the two halves of a pair, then the numbers printed under the page', () => {
        const halves = [1, 2].map((index) => (
            new FoliatePageDocumentEntity(document, index, 0, 0, Infinity, false, null, 0, 0, 1)
        ));
        const feet = ['', '12'].map((text) => Object.assign(document.createElement('div'), {
            textContent: text, getBoundingClientRect: () => new DOMRect(5, 6, 7, 8),
        }));

        const page = repository.readPage(new FoliateNearbyPageEntity(0, 1, 3, halves, feet));

        expect([page.offset, page.sectionIndex, page.page]).toEqual([0, 1, 3]);
        expect(cutPage.mock.calls).toEqual(halves.map((half) => [half, new Map()]));
        expect(page.pieces.map(({ kind, text }) => [kind, text])).toEqual([['text', 'a'], ['text', 'a'], ['pageNumber', '12']]);
        const { key, language, left, top, right, bottom } = page.pieces[2];
        expect([key, language]).toEqual(['1:3:number1', '']);
        expect([left, top, right, bottom]).toEqual([5, 6, 12, 14]);
    });

    it('a link and a badge are clicked', () => {
        expect(press(ScreenReaderPieceKindEnum.Link, find('<a href="#x">a</a>', 'a'))).toEqual(['click a 0 0']);
        expect(press(ScreenReaderPieceKindEnum.Badge, find('<button></button>', 'button'))).toEqual(['click button 0 0']);
    });

    it('a picture is tapped in its middle, and one in a link is a click on the link too', () => {
        expect(press(ScreenReaderPieceKindEnum.Image, find('<img>', 'img'))).toEqual(['pointerdown img 20 40', 'pointerup img 20 40']);
        document.body.replaceWith(document.createElement('body'));
        expect(press(ScreenReaderPieceKindEnum.Image, find('<a href="#x"><img></a>', 'img')))
            .toEqual(['pointerdown img 20 40', 'pointerup img 20 40', 'click a 0 0']);
    });

    it('a piece a tap does nothing with is left alone', () => {
        expect(press(ScreenReaderPieceKindEnum.Text, null)).toEqual([]);
        expect(press(ScreenReaderPieceKindEnum.Image, null)).toEqual([]);
    });

    it('taps with the first finger, the only one a picture listens to', () => {
        const picture = find('<img>', 'img');
        const onDown = jest.fn();
        picture.addEventListener('pointerdown', (event) => onDown((event as PointerEvent).isPrimary));

        repository.press(buildPiece(ScreenReaderPieceKindEnum.Image, picture));

        expect(onDown.mock.calls).toEqual([[true]]);
    });
});
