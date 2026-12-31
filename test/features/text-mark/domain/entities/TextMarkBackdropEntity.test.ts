import { SharedCssColorEntity } from '@src/core/shared/domain/entities/SharedCssColorEntity';
import { TextMarkBackdropEntity } from '@src/features/text-mark/domain/entities/TextMarkBackdropEntity';
import { TextMarkBlendModeEnum } from '@src/features/text-mark/domain/entities/TextMarkBlendModeEnum';
import type { TextMarkFillEntity } from '@src/features/text-mark/domain/entities/TextMarkFillEntity';

const NOTHING = 'rgba(0, 0, 0, 0)';
const DARK_PAGE = 'rgb(18, 18, 18)';
const LIGHT_PAGE = 'rgb(251, 249, 248)';
const LIGHT_TEXT = 'rgb(230, 230, 230)';
const DARK_TEXT = 'rgb(28, 28, 27)';
const YELLOW = '#ffeb3b';
const BLUE = '#42a5f5';

function buildBackdrop(
    painted: string,
    page: string | null,
    textColors: readonly string[],
): TextMarkBackdropEntity {
    return new TextMarkBackdropEntity(
        new SharedCssColorEntity(painted),
        page === null ? null : new SharedCssColorEntity(page),
        textColors.map((value) => new SharedCssColorEntity(value)),
    );
}

/** What CSS shows of [fill] over one channel, 0 to 1, by the formulas of its compositing spec. */
function blendChannel(blendMode: TextMarkBlendModeEnum, under: number, fill: number): number {
    switch (blendMode) {
    case TextMarkBlendModeEnum.Multiply:
        return under * fill;
    case TextMarkBlendModeEnum.Screen:
        return under + fill - under * fill;
    case TextMarkBlendModeEnum.ColorDodge:
        if (under === 0) {
            return 0;
        }
        return fill === 1 ? 1 : Math.min(1, under / (1 - fill));
    default:
        if (under === 1) {
            return 1;
        }
        return fill === 0 ? 0 : 1 - Math.min(1, (1 - under) / fill);
    }
}

/** What the reader sees of [fill] over [painted], on [page]: the fill blends with what the WebView paints alone. */
function showFill(fill: TextMarkFillEntity, painted: string, page: string): SharedCssColorEntity {
    const paintedColor = new SharedCssColorEntity(painted);
    const { alpha } = paintedColor;
    const channels = fill.color.rgb!.map((channel, i) => {
        const blended = blendChannel(fill.blendMode, paintedColor.rgb![i] / 255, channel / 255);
        return ((1 - alpha) * (channel / 255) + alpha * blended) * 255;
    });
    // An opaque fill leaves no page to see.
    expect(new SharedCssColorEntity(page).isOpaque).toBe(true);
    return new SharedCssColorEntity(`rgb(${channels.join(', ')})`);
}

describe('TextMarkBackdropEntity.color', () => {
    it.each([
        ['the page, where the book paints nothing', NOTHING, DARK_PAGE, DARK_PAGE],
        ['the book\'s, where it is solid', 'rgb(255, 244, 231)', DARK_PAGE, 'rgb(255, 244, 231)'],
        ['one over the other, where it is translucent', 'rgba(255, 255, 255, 0.5)', 'rgb(0, 0, 0)', 'rgb(127.5, 127.5, 127.5)'],
        ['white, before the page is known', NOTHING, null, 'rgb(255, 255, 255)'],
    ])('is %s', (_name, painted, page, expected) => {
        expect(buildBackdrop(painted, page, []).color.value).toBe(expected);
    });
});

describe('TextMarkBackdropEntity.chooseLineColor', () => {
    it.each([
        ['blue on the dark page', BLUE, DARK_PAGE],
        // 3.03 on white, just enough.
        ['a grey just clear enough', 'rgb(148, 148, 148)', 'rgb(255, 255, 255)'],
        ['a colour written another way', 'color(srgb 1 1 0)', LIGHT_PAGE],
    ])('leaves %s as it is', (_name, color, page) => {
        expect(buildBackdrop(NOTHING, page, []).chooseLineColor(new SharedCssColorEntity(color)).value).toBe(color);
    });

    it.each([
        ['yellow on the light page', YELLOW, LIGHT_PAGE, 'rgb(0, 0, 0)'],
        ['a dark blue on the dark page', 'rgb(20, 20, 90)', DARK_PAGE, 'rgb(255, 255, 255)'],
    ])('%s keeps its hue and gets just dark or light enough', (_name, value, page, endValue) => {
        const backdrop = buildBackdrop(NOTHING, page, []);
        const own = new SharedCssColorEntity(value);
        const end = new SharedCssColorEntity(endValue);

        const line = backdrop.chooseLineColor(own);

        const share = (line.rgb![0] - own.rgb![0]) / (end.rgb![0] - own.rgb![0]);
        expect(own.buildMixedWith(end, share).value).toBe(line.value);
        expect(line.measureContrastWith(backdrop.color)).toBeGreaterThanOrEqual(3.3);
        expect(own.buildMixedWith(end, share - 0.02).measureContrastWith(backdrop.color)).toBeLessThan(3.3);
    });
});

describe('TextMarkBackdropEntity at its limits', () => {
    afterEach(() => jest.restoreAllMocks());

    it('a line of just 3 is left alone, and one of just 3.3 is clear enough', () => {
        const measure = jest.spyOn(SharedCssColorEntity.prototype, 'measureContrastWith').mockReturnValue(3);
        const backdrop = buildBackdrop(NOTHING, LIGHT_PAGE, []);
        const black = new SharedCssColorEntity('rgb(0, 0, 0)');
        jest.spyOn(SharedCssColorEntity.prototype, 'findClearestEnd').mockReturnValue(black);
        const line = new SharedCssColorEntity('rgb(200, 100, 0)');
        expect(backdrop.chooseLineColor(line)).toBe(line);

        measure.mockReturnValueOnce(1).mockReturnValue(3.3);
        expect(backdrop.chooseLineColor(line).value).toBe('rgb(196, 98, 0)');
    });

    it('a fill just different enough is taken, the usual one first', () => {
        jest.spyOn(SharedCssColorEntity.prototype, 'measureDifferenceFrom').mockReturnValueOnce(0.07)
            .mockReturnValueOnce(0.01).mockReturnValue(0.08);

        expect(buildBackdrop(NOTHING, LIGHT_PAGE, [DARK_TEXT]).chooseFill(new SharedCssColorEntity(YELLOW)).color.value)
            .toBe('rgb(252.20, 244.80, 191.30)');
    });

    it('where every fill makes the text too hard to read, nothing is filled', () => {
        jest.spyOn(SharedCssColorEntity.prototype, 'measureContrastWith').mockReturnValueOnce(4.5).mockReturnValue(1);

        const fill = buildBackdrop(NOTHING, LIGHT_PAGE, [DARK_TEXT]).chooseFill(new SharedCssColorEntity(YELLOW));

        expect([fill.blendMode, fill.color.value]).toEqual([TextMarkBlendModeEnum.Multiply, 'rgb(255, 255, 255)']);
    });

    it.each(['rgb(0, 0, 0)', 'rgb(255, 255, 255)'])('black text on a black page takes no fill of %s: none shows', (mark) => {
        const fill = buildBackdrop('rgb(0, 0, 0)', LIGHT_PAGE, ['rgb(0, 0, 0)']).chooseFill(new SharedCssColorEntity(mark));

        expect([fill.blendMode, fill.color.value]).toEqual([TextMarkBlendModeEnum.Multiply, 'rgb(255.00, 255.00, 255.00)']);
    });

    it('where no fill can be told from the page well enough, the clearest is taken', () => {
        jest.spyOn(SharedCssColorEntity.prototype, 'measureDifferenceFrom')
            .mockReturnValueOnce(0.01).mockReturnValueOnce(0.01).mockReturnValueOnce(0.03).mockReturnValue(0.02);

        // The third: the second strength, four tenths.
        expect(buildBackdrop(NOTHING, LIGHT_PAGE, [DARK_TEXT]).chooseFill(new SharedCssColorEntity(YELLOW)).color.value)
            .toBe('rgb(252.60, 243.40, 172.40)');
    });
});

describe('TextMarkBackdropEntity.chooseFill', () => {
    /** Colours a mark may have: the five of highlights, the search's, and the lookup's of each theme. */
    const COLORS = [YELLOW, BLUE, '#66bb6a', '#f48fb1', '#ce93d8', '#ffa500', 'rgb(127, 127, 127)', 'rgb(255, 255, 255)', 'rgb(0, 0, 0)'];

    it.each<[string, string, string, string[], TextMarkBlendModeEnum, string]>([
        ['dark text on the light page', NOTHING, LIGHT_PAGE, [DARK_TEXT], TextMarkBlendModeEnum.Multiply,
            'rgb(252.20, 244.80, 191.30)'],
        ['light text on the dark page', NOTHING, DARK_PAGE, [LIGHT_TEXT], TextMarkBlendModeEnum.Screen,
            'rgb(89.10, 83.10, 30.30)'],
        ['no text, a light page', NOTHING, LIGHT_PAGE, [], TextMarkBlendModeEnum.Multiply, 'rgb(252.20, 244.80, 191.30)'],
        ['no text, a dark page', NOTHING, DARK_PAGE, [], TextMarkBlendModeEnum.Screen, 'rgb(89.10, 83.10, 30.30)'],
    ])('%s: three tenths of the mark\'s colour over the page', (_name, painted, page, textColors, blendMode, expected) => {
        const fill = buildBackdrop(painted, page, textColors).chooseFill(new SharedCssColorEntity(YELLOW));

        expect([fill.blendMode, fill.color.value]).toEqual([blendMode, expected]);
    });

    it('on a page the book paints, blends to three tenths of the mark\'s colour over it', () => {
        const painted = 'rgb(255, 244, 231)';
        const fill = buildBackdrop(painted, DARK_PAGE, ['rgb(0, 0, 0)']).chooseFill(new SharedCssColorEntity(BLUE));

        const shown = showFill(fill, painted, DARK_PAGE);

        expect(fill.blendMode).toBe(TextMarkBlendModeEnum.Multiply);
        // Multiplying lifts no channel.
        shown.rgb!.forEach((channel, i) => {
            expect(channel).toBeCloseTo(Math.min([255, 244, 231][i] * 0.7 + [66, 165, 245][i] * 0.3, [255, 244, 231][i]), 1);
        });
    });

    it.each<[string, string, string, string]>([
        ['the light page', NOTHING, LIGHT_PAGE, DARK_TEXT],
        ['the dark page', NOTHING, DARK_PAGE, LIGHT_TEXT],
        ['a mid grey page of the book\'s, its text dark', 'rgb(140, 140, 140)', LIGHT_PAGE, 'rgb(0, 0, 0)'],
        ['a mid grey page of the book\'s, its text light', 'rgb(100, 100, 100)', DARK_PAGE, 'rgb(255, 255, 255)'],
        ['a black page of the book\'s', 'rgb(0, 0, 0)', LIGHT_PAGE, 'rgb(200, 200, 200)'],
        ['a white page of the book\'s', 'rgb(255, 255, 255)', DARK_PAGE, 'rgb(60, 60, 60)'],
        ['a translucent box on the dark page', 'rgba(255, 255, 255, 0.2)', DARK_PAGE, LIGHT_TEXT],
        ['a translucent box on the light page', 'rgba(0, 0, 0, 0.2)', LIGHT_PAGE, DARK_TEXT],
        ['blue text on the dark page', NOTHING, DARK_PAGE, 'rgb(142, 156, 176)'],
        ['a coloured page of the book\'s', 'rgb(120, 40, 40)', LIGHT_PAGE, 'rgb(250, 240, 230)'],
        ['a green page of the book\'s, two channels empty', 'rgb(0, 160, 0)', LIGHT_PAGE, 'rgb(0, 0, 0)'],
        ['a blue page of the book\'s, one channel full', 'rgb(60, 60, 255)', DARK_PAGE, 'rgb(255, 255, 255)'],
    ])('on %s every mark keeps the text at 4.5 and can be told from the page', (_name, painted, page, text) => {
        const backdrop = buildBackdrop(painted, page, [text]);

        for (const color of COLORS) {
            const fill = backdrop.chooseFill(new SharedCssColorEntity(color));
            const shown = showFill(fill, painted, page);
            const shownText = new SharedCssColorEntity(`rgb(${new SharedCssColorEntity(text).rgb!
                .map((channel, i) => blendChannel(fill.blendMode, channel / 255, fill.color.rgb![i] / 255) * 255)
                .join(', ')})`);

            // The channels are rounded to a hundredth.
            expect(shownText.measureContrastWith(shown)).toBeGreaterThanOrEqual(4.49);
            expect(shown.measureDifferenceFrom(backdrop.color)).toBeGreaterThanOrEqual(0.0695);
        }
    });

    it('goes by the least readable of the marked texts', () => {
        const alone = buildBackdrop(NOTHING, DARK_PAGE, [LIGHT_TEXT]).chooseFill(new SharedCssColorEntity(YELLOW));
        const together = buildBackdrop(NOTHING, DARK_PAGE, [LIGHT_TEXT, 'rgb(130, 130, 130)'])
            .chooseFill(new SharedCssColorEntity(YELLOW));

        expect(together.color.rgb![0]).toBeLessThan(alone.color.rgb![0]);
    });

    it.each([
        ['dark', 'rgb(140, 140, 140)', LIGHT_PAGE, 'rgb(0, 0, 0)', TextMarkBlendModeEnum.ColorDodge, TextMarkBlendModeEnum.Multiply],
        ['light', 'rgb(100, 100, 100)', DARK_PAGE, 'rgb(255, 255, 255)', TextMarkBlendModeEnum.ColorBurn, TextMarkBlendModeEnum.Screen],
    ])('moves a page away from %s text only where the WebView paints it', (_name, painted, page, text, away, towards) => {
        const translucent = painted.replace('rgb', 'rgba').replace(')', ', 0.98)');
        const covering = painted.replace('rgb', 'rgba').replace(')', ', 0.99)');
        const mark = new SharedCssColorEntity(text === 'rgb(0, 0, 0)' ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)');

        expect(buildBackdrop(covering, page, [text]).chooseFill(mark).blendMode).toBe(away);
        expect(buildBackdrop(translucent, page, [text]).chooseFill(mark).blendMode).toBe(towards);
    });

    it('burns a page of the book\'s to three tenths of the mark\'s colour over it', () => {
        const painted = 'rgb(100, 100, 100)';
        const fill = buildBackdrop(painted, DARK_PAGE, ['rgb(255, 255, 255)']).chooseFill(new SharedCssColorEntity('rgb(0, 0, 0)'));

        expect(showFill(fill, painted, DARK_PAGE).rgb![0]).toBeCloseTo(70, 1);
    });

    it('a page painted in a colour written another way still gives a fill', () => {
        const fill = buildBackdrop('color(srgb 1 1 1)', LIGHT_PAGE, [DARK_TEXT]).chooseFill(new SharedCssColorEntity(YELLOW));

        expect(fill.color.rgb).toHaveLength(3);
    });

    it('faint text of the book\'s keeps the contrast it has, and the mark its usual strength', () => {
        const painted = 'rgb(150, 150, 150)';
        const fill = buildBackdrop(painted, LIGHT_PAGE, ['rgb(80, 80, 80)']).chooseFill(new SharedCssColorEntity('rgb(255, 255, 255)'));

        expect(fill.blendMode).toBe(TextMarkBlendModeEnum.ColorDodge);
        expect(showFill(fill, painted, LIGHT_PAGE).rgb![0]).toBeCloseTo(150 * 0.7 + 255 * 0.3, 1);
    });

    it('a mark whose colour is written another way hides no text', () => {
        const backdrop = buildBackdrop(NOTHING, LIGHT_PAGE, [DARK_TEXT]);
        const fill = backdrop.chooseFill(new SharedCssColorEntity('color(srgb 1 1 0)'));

        expect(fill.color.rgb).toHaveLength(3);
        expect(new SharedCssColorEntity(DARK_TEXT).measureContrastWith(fill.color)).toBeGreaterThanOrEqual(4.5);
    });

    it('makes text the book itself makes hard to read no harder', () => {
        const [painted, text] = ['rgb(255, 255, 255)', 'rgb(170, 170, 170)'];
        const fill = buildBackdrop(painted, DARK_PAGE, [text]).chooseFill(new SharedCssColorEntity(BLUE));
        const shown = showFill(fill, painted, DARK_PAGE);
        const shownText = new SharedCssColorEntity(`rgb(${fill.color.rgb!
            .map((channel) => blendChannel(fill.blendMode, 170 / 255, channel / 255) * 255).join(', ')})`);

        expect(shownText.measureContrastWith(shown)! + 0.01)
            .toBeGreaterThanOrEqual(new SharedCssColorEntity(text).measureContrastWith(new SharedCssColorEntity(painted))!);
    });
});
