import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';
import { TextStyleTextColorEntity } from '@src/features/text-style/domain/entities/TextStyleTextColorEntity';

const NOTHING = 'rgba(0, 0, 0, 0)';
const DARK_PAGE = 'rgb(18, 18, 18)';
const LIGHT_PAGE = 'rgb(251, 249, 248)';
const LIGHT_TEXT = 'rgb(230, 230, 230)';
const DARK_TEXT = 'rgb(28, 28, 27)';

/** The colour a text of [bookColor] over [backdrop] is shown in; null for the reader's own. */
function chooseColor(
    bookColor: string | null,
    backdrop: string,
    fontColor: string,
    pageColor: string | null,
): string | null {
    const buildColor = (value: string): SharedCssColorEntity => new SharedCssColorEntity(value);
    return new TextStyleTextColorEntity(bookColor === null ? null : buildColor(bookColor), buildColor(backdrop))
        .chooseColor(buildColor(fontColor), pageColor === null ? null : buildColor(pageColor))?.value ?? null;
}

describe('TextStyleTextColorEntity', () => {
    it.each<[string, string | null, string, string, string | null, string | null]>([
        ['no colours of the book\'s: the reader\'s', null, NOTHING, LIGHT_TEXT, DARK_PAGE, null],
        // The reader's text and page are the reader's choice, clear or not.
        ['no colours of the book\'s, a faint text of the reader\'s: the reader\'s', null, NOTHING,
            'rgb(60, 60, 60)', DARK_PAGE, null],
        ['no colours of the book\'s, a faint text of a hue: the reader\'s', null, NOTHING, 'rgb(60, 0, 0)', DARK_PAGE, null],
        ['both set, the background solid: the book\'s, clear or not', 'rgb(200, 200, 200)', 'rgb(255, 255, 255)',
            DARK_TEXT, LIGHT_PAGE, 'rgb(200, 200, 200)'],
        ['a background as good as solid: the book\'s', 'rgb(200, 200, 200)', 'rgba(255, 255, 255, 0.99)',
            DARK_TEXT, LIGHT_PAGE, 'rgb(200, 200, 200)'],
        ['a translucent background: not as the book has it', 'rgb(200, 200, 200)', 'rgba(255, 255, 255, 0.98)',
            DARK_TEXT, LIGHT_PAGE, null],
        ['only the background, light, in the dark theme: black', null, 'rgb(255, 244, 231)',
            LIGHT_TEXT, DARK_PAGE, 'rgb(0, 0, 0)'],
        ['only the background, dark, in the light theme: white', null, 'rgb(20, 20, 60)',
            DARK_TEXT, LIGHT_PAGE, 'rgb(255, 255, 255)'],
        ['only the background, the reader\'s colour clear on it: the reader\'s', null, 'rgb(255, 244, 231)',
            DARK_TEXT, LIGHT_PAGE, null],
        ['only the background, before the page is known', null, 'rgb(255, 244, 231)',
            LIGHT_TEXT, null, 'rgb(0, 0, 0)'],
        ['a translucent background, before the page is known: the reader\'s', null, 'rgba(255, 244, 231, 0.5)',
            LIGHT_TEXT, null, null],
        ['only the text, clear on the page: the book\'s', 'rgb(255, 170, 120)', NOTHING,
            LIGHT_TEXT, DARK_PAGE, 'rgb(255, 170, 120)'],
        ['only the text, before the page is known: the book\'s', 'rgb(0, 0, 140)', NOTHING,
            LIGHT_TEXT, null, 'rgb(0, 0, 140)'],
        ['a grey text not clear on the page: the reader\'s', 'rgb(60, 62, 60)', NOTHING, LIGHT_TEXT, DARK_PAGE, null],
        ['a grey text not clear on the page, nor is the reader\'s: still the reader\'s', 'rgb(60, 62, 60)', NOTHING,
            'rgb(70, 70, 70)', DARK_PAGE, null],
        ['a grey text not clear on a translucent box, the reader\'s clear: the reader\'s', 'rgb(0, 0, 0)',
            'rgba(255, 255, 255, 0.1)', LIGHT_TEXT, DARK_PAGE, null],
        ['a grey text not clear on a translucent box, nor is the reader\'s: black', 'rgb(255, 255, 255)',
            'rgba(255, 255, 255, 0.8)', LIGHT_TEXT, DARK_PAGE, 'rgb(0, 0, 0)'],
        ['a colour written another way: the book\'s', 'color(srgb 0 0 0)', NOTHING, LIGHT_TEXT, DARK_PAGE,
            'color(srgb 0 0 0)'],
        // 4.54 and 4.48 on white.
        ['a grey just clear enough: the book\'s', 'rgb(118, 118, 118)', NOTHING, DARK_TEXT, 'rgb(255, 255, 255)',
            'rgb(118, 118, 118)'],
        ['a grey not quite clear enough: the reader\'s', 'rgb(119, 119, 119)', NOTHING, DARK_TEXT,
            'rgb(255, 255, 255)', null],
        // Half as strong, black shows as a mid grey: 3.95 on white.
        ['a translucent black: judged as it shows', 'rgba(0, 0, 0, 0.5)', NOTHING, DARK_TEXT, 'rgb(255, 255, 255)', null],
    ])('%s', (_name, bookColor, backdrop, fontColor, pageColor, expected) => {
        expect(chooseColor(bookColor, backdrop, fontColor, pageColor)).toBe(expected);
    });

    it.each([
        ['dark blue on the dark page', 'rgb(0, 0, 140)', DARK_PAGE],
        ['pale yellow on the light page', 'rgb(240, 230, 120)', LIGHT_PAGE],
        ['a reader\'s colour on a box', null, 'rgb(90, 20, 20)'],
    ])('%s keeps its hue, and is as little darker or lighter as it takes to be clear', (_name, bookColor, behind) => {
        const readerColor = 'rgb(140, 40, 40)';
        const isOnPage = bookColor !== null;
        const shown = new SharedCssColorEntity(
            chooseColor(bookColor, isOnPage ? NOTHING : behind, readerColor, isOnPage ? behind : LIGHT_PAGE)!,
        );
        const own = new SharedCssColorEntity(bookColor ?? readerColor);
        const backdrop = new SharedCssColorEntity(behind);
        const end = backdrop.findClearestEnd();
        const share = (shown.rgb![0] - own.rgb![0]) / (end.rgb![0] - own.rgb![0]);
        const isClear = (color: SharedCssColorEntity): boolean => {
            const negative = color.buildNegative()!;
            return color.measureContrastWith(backdrop)! >= 7
                && negative.measureContrastWith(negative.findClearestEnd())! >= 7;
        };

        expect(own.buildMixedWith(end, share).value).toBe(shown.value);
        expect(isClear(shown)).toBe(true);
        expect(isClear(own.buildMixedWith(end, share - 0.02))).toBe(false);
    });

    it('4.5 is clear enough to be left alone, and 7 to be the shade taken', () => {
        const measure = jest.spyOn(SharedCssColorEntity.prototype, 'measureContrastWith').mockReturnValue(4.5);
        expect(chooseColor('rgb(0, 0, 100)', NOTHING, LIGHT_TEXT, DARK_PAGE)).toBe('rgb(0, 0, 100)');

        // The first two: whether it is readable as it is, once, and which end stands out from the page.
        measure.mockReset().mockReturnValueOnce(1).mockReturnValue(7);
        expect(chooseColor('rgb(100, 0, 0)', NOTHING, LIGHT_TEXT, DARK_PAGE)).toBe('rgb(103.1, 5.1, 5.1)');
        measure.mockRestore();
    });

    it('a translucent colour is made clear from what it shows as', () => {
        const shown = chooseColor('rgba(200, 0, 0, 0.3)', NOTHING, DARK_TEXT, 'rgb(255, 255, 255)')!;
        const [red, green, blue] = new SharedCssColorEntity(shown).rgb!;

        expect(red).toBeGreaterThan(green);
        expect(green).toBe(blue);
        expect(green).toBeGreaterThan(0);
    });
});

describe('TextStyleTextColorEntity.findShownBackdrop', () => {
    it.each<[string, string, string | null, string | null]>([
        ['nothing of the book\'s: the page', NOTHING, DARK_PAGE, DARK_PAGE],
        ['a solid background', 'rgb(1, 2, 3)', DARK_PAGE, 'rgb(1, 2, 3)'],
        ['a translucent one, over the page', 'rgba(0, 0, 0, 0.5)', 'rgb(100, 100, 100)', 'rgb(50, 50, 50)'],
        ['a solid one before the page is known', 'rgb(1, 2, 3)', null, 'rgb(1, 2, 3)'],
        ['as good as solid before the page is known', 'rgba(1, 2, 3, 0.99)', null, 'rgba(1, 2, 3, 0.99)'],
        ['a translucent one before the page is known: unknown', 'rgba(0, 0, 0, 0.5)', null, null],
        ['nothing before the page is known: unknown', NOTHING, null, null],
    ])('%s', (_label, backdrop, pageColor, expected) => {
        const entity = new TextStyleTextColorEntity(null, new SharedCssColorEntity(backdrop));

        expect(entity.findShownBackdrop(pageColor === null ? null : new SharedCssColorEntity(pageColor))?.value ?? null)
            .toBe(expected);
    });
});
