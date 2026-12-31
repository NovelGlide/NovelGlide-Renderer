import { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import { TextMarkBlendModeEnum } from './TextMarkBlendModeEnum';
import { TextMarkFillCandidateEntity } from './TextMarkFillCandidateEntity';
import { TextMarkFillEntity } from './TextMarkFillEntity';

/** The least contrast marked text keeps with its fill. */
const MIN_TEXT_CONTRAST = 4.5;

/** The least contrast of a line or a frame with the page. */
const MIN_LINE_CONTRAST = 3;

/**
 * The contrast a line is given when it falls short: a little more than the
 * least, as a picture isn't all of its average colour.
 */
const CLEAR_LINE_CONTRAST = 3.3;

/**
 * How different a fill looks from the page at least: as much as the palest
 * highlight, yellow, does on the reader's light page.
 */
const MIN_FILL_DIFFERENCE = 0.07;

/** How much of a mark's colour its fill holds, the rest being the page: the usual share first. */
const USUAL_STRENGTH = 0.3;
const STRENGTHS = [USUAL_STRENGTH, 0.4, 0.25, 0.5, 0.2, 0.6, 0.15, 0.1];

/** How far a mark's colour is moved to black or white where it can't be told from the page. */
const SHADES = [0, 0.2, 0.4, 0.6, 0.8, 1];

/** The alpha from which a painted colour covers the page under it: a picture's is an average. */
const MIN_COVERING_ALPHA = 0.99;

/**
 * What a mark is drawn over: the colours of the marked text and of what is behind
 * it. It says which colour a mark takes there.
 */
export class TextMarkBackdropEntity {
    private readonly _black = new SharedCssColorEntity('rgb(0, 0, 0)');

    private readonly _white = new SharedCssColorEntity('rgb(255, 255, 255)');

    constructor(
        /** What the WebView paints behind the text; transparent where the host's page shows. */
        private readonly _paintedColor: SharedCssColorEntity,
        /** The reader's page, which the host paints behind the WebView; null until it is known. */
        private readonly _pageColor: SharedCssColorEntity | null,
        /** The colours of the marked text, each once. */
        private readonly _textColors: readonly SharedCssColorEntity[],
    ) {}

    /** The colour behind the text as the reader sees it. */
    get color(): SharedCssColorEntity {
        // The page is white until the host has sent its colour.
        return this._paintedColor.buildOver(this._pageColor ?? this._white);
    }

    /**
     * The colour of a line or a frame whose own is [color]: the same hue, darker or
     * lighter only where it can't be made out.
     */
    chooseLineColor(color: SharedCssColorEntity): SharedCssColorEntity {
        const behind = this.color;
        const contrast = color.measureContrastWith(behind);
        return contrast === null || contrast >= MIN_LINE_CONTRAST
            ? color
            : color.findClearTowards(
                behind.findClearestEnd(),
                (lineColor) => (lineColor.measureContrastWith(behind) ?? 0) >= CLEAR_LINE_CONTRAST,
            );
    }

    /**
     * The fill of a mark of [color]: that colour at its usual strength where the text
     * stays readable and the mark can be told from the page. Else another strength,
     * then a darker or lighter shade of it. Where nothing gives both, the text is
     * kept readable; text the book itself makes hard to read gets no harder.
     */
    chooseFill(color: SharedCssColorEntity): TextMarkFillEntity {
        const behind = this.color;
        const leastContrast = this._measureTextContrast(behind);
        const faintCandidates: TextMarkFillCandidateEntity[] = [];
        for (const candidate of this._listCandidates(color, behind)) {
            if (candidate.textContrast >= leastContrast) {
                if (candidate.difference >= MIN_FILL_DIFFERENCE) {
                    return candidate.fill;
                }
                faintCandidates.push(candidate);
            }
        }
        const greatest = Math.max(...faintCandidates.map((candidate) => candidate.difference));
        // White multiplied is no change: a mark that can't be shown hides no text.
        return faintCandidates.find((candidate) => candidate.difference === greatest)?.fill
            ?? new TextMarkFillEntity(this._white, TextMarkBlendModeEnum.Multiply);
    }

    /** What a mark of [color] can be filled with over [behind], its usual look first. */
    private* _listCandidates(
        color: SharedCssColorEntity,
        behind: SharedCssColorEntity,
    ): Generator<TextMarkFillCandidateEntity> {
        const blendModes = this._listBlendModes(behind);
        for (const shade of SHADES) {
            for (const strength of STRENGTHS) {
                for (const end of [this._black, this._white]) {
                    const shaded = color.buildMixedWith(end, shade);
                    const target = behind.buildMixedWith(shaded, strength);
                    for (const blendMode of blendModes) {
                        yield this._buildCandidate(target, behind, blendMode);
                    }
                }
            }
        }
    }

    /**
     * The modes that keep the marked text, dark or light, as it is. Only a page painted
     * in the WebView can be moved away from the text's colour: where the host's shows,
     * there is nothing to blend with.
     */
    private _listBlendModes(behind: SharedCssColorEntity): TextMarkBlendModeEnum[] {
        const textColor = this._textColors[0] ?? behind.findClearestEnd();
        const [towardsText, awayFromText] = textColor.findDarkerOf(behind) === textColor
            ? [TextMarkBlendModeEnum.Multiply, TextMarkBlendModeEnum.ColorDodge]
            : [TextMarkBlendModeEnum.Screen, TextMarkBlendModeEnum.ColorBurn];
        return this._paintedColor.alpha < MIN_COVERING_ALPHA
            ? [towardsText]
            : [towardsText, awayFromText];
    }

    /** The fill that brings [behind] closest to [target] in [blendMode], and how it looks. */
    private _buildCandidate(
        target: SharedCssColorEntity,
        behind: SharedCssColorEntity,
        blendMode: TextMarkBlendModeEnum,
    ): TextMarkFillCandidateEntity {
        const { alpha } = this._paintedColor;
        const paintedLevels = this._readLevels(this._paintedColor);
        const fillLevels = this._readLevels(target).map((level, i) => (
            this._findFillLevel(blendMode, level, paintedLevels[i], alpha)
        ));
        // Where the page shows through, the fill covers it with its own colour.
        const filled = this._buildColor(fillLevels.map((level, i) => (
            (1 - alpha) * level + alpha * this._blend(blendMode, paintedLevels[i], level)
        )));
        const textContrasts = this._textColors.map((textColor) => {
            const textLevels = this._readLevels(textColor.buildOver(behind));
            const filledText = this._buildColor(fillLevels.map((level, i) => (
                this._blend(blendMode, textLevels[i], level)
            )));
            return filledText.measureContrastWith(filled) ?? MIN_TEXT_CONTRAST;
        });
        return new TextMarkFillCandidateEntity(
            new TextMarkFillEntity(this._buildColor(fillLevels), blendMode),
            Math.min(MIN_TEXT_CONTRAST, ...textContrasts),
            filled.measureDifferenceFrom(behind),
        );
    }

    /**
     * One channel of the fill that shows [target] once blended in [blendMode] over
     * [painted], a colour of [alpha]: {@link _blend} the other way round.
     */
    private _findFillLevel(
        blendMode: TextMarkBlendModeEnum,
        target: number,
        painted: number,
        alpha: number,
    ): number {
        switch (blendMode) {
        case TextMarkBlendModeEnum.Multiply:
            return this._measureShare(target, 1 - alpha + alpha * painted);
        case TextMarkBlendModeEnum.Screen:
            return 1 - this._measureShare(1 - target, 1 - alpha * painted);
            // This one and the next only for a painted page: `_listBlendModes`.
        case TextMarkBlendModeEnum.ColorDodge:
            return 1 - this._measureShare(painted, target);
        case TextMarkBlendModeEnum.ColorBurn:
        default:
            return this._measureShare(1 - painted, 1 - target);
        }
    }

    /** One channel of [fill] blended over an opaque [under], as CSS defines each mode. */
    private _blend(blendMode: TextMarkBlendModeEnum, under: number, fill: number): number {
        switch (blendMode) {
        case TextMarkBlendModeEnum.Multiply:
            return under * fill;
        case TextMarkBlendModeEnum.Screen:
            return under + fill - under * fill;
        case TextMarkBlendModeEnum.ColorDodge:
            return under === 0 ? 0 : this._measureShare(under, 1 - fill);
        case TextMarkBlendModeEnum.ColorBurn:
        default:
            return under === 1 ? 1 : 1 - this._measureShare(1 - under, fill);
        }
    }

    /** [part] as a share of [whole], 1 at most: no channel gets past black or white. */
    private _measureShare(part: number, whole: number): number {
        return part >= whole ? 1 : part / whole;
    }

    private _measureTextContrast(behind: SharedCssColorEntity): number {
        return Math.min(MIN_TEXT_CONTRAST, ...this._textColors.map((textColor) => (
            textColor.buildOver(behind).measureContrastWith(behind) ?? MIN_TEXT_CONTRAST
        )));
    }

    /** The channels of [color] from 0 to 1; those of black for one that can't be read. */
    private _readLevels(color: SharedCssColorEntity): number[] {
        return (color.rgb ?? [0, 0, 0]).map((channel) => channel / 255);
    }

    private _buildColor(levels: readonly number[]): SharedCssColorEntity {
        return new SharedCssColorEntity(
            `rgb(${levels.map((level) => (level * 255).toFixed(2)).join(', ')})`,
        );
    }
}
