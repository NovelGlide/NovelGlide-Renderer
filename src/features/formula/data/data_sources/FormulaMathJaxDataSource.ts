import * as fontModule from '@mathjax/mathjax-newcm-font/mjs/svg.js';
import { liteAdaptor, type LiteAdaptor } from '@mathjax/src/mjs/adaptors/liteAdaptor.js';
import type { LiteElement } from '@mathjax/src/mjs/adaptors/lite/Element.js';
import type { MathDocument } from '@mathjax/src/mjs/core/MathDocument.js';
import { RegisterHTMLHandler } from '@mathjax/src/mjs/handlers/html.js';
import { MathML } from '@mathjax/src/mjs/input/mathml.js';
import { mathjax } from '@mathjax/src/mjs/mathjax.js';
import * as directionModule from '@mathjax/src/mjs/output/common/Direction.js';
import { SVG } from '@mathjax/src/mjs/output/svg.js';

import { FORMULA_DRAWING_BLEED, FormulaDrawingEntity } from '../../domain/entities/FormulaDrawingEntity';

/** The units of MathJax's SVG in one `em`. */
const UNITS_PER_EM = 1000;

/**
 * The room over and under the ink, in `em`: an edge between two pixels would
 * cut some off, and a wide accent stands higher than MathJax reckons.
 */
const ROOM_ABOVE = 0.12;
const ROOM_BELOW = 0.05;

/** What MathJax notes on its elements for scripts and screen readers. */
const DATA_ATTRIBUTES = / data-[\w-]+="[^"]*"/g;

/** How MathJax marks the box it paints behind a part with a background colour. */
const BACKGROUND_ATTRIBUTE = 'data-bgcolor';

/** The colour of what the formula gives no colour: the text's. */
const TEXT_COLOR = 'currentColor';

/** How far a colour goes past its part's edge, so that the edge shows no text colour. */
const COLOR_BLEED = 50;

/** How MathJax marks a part of a formula it could not read. */
const ERROR_NODE = 'data-mml-node="merror"';

/**
 * MathJax, turning MathML into SVG with no page: it runs in the formula
 * worker, where there is no DOM. The basic glyphs come with it. The rest are
 * in files by script and style (Greek, double-struck, …), loaded one by one
 * the first time a formula needs one.
 */
export class FormulaMathJaxDataSource {
    private readonly _adaptor: LiteAdaptor = liteAdaptor();
    private readonly _mathDocument: MathDocument<LiteElement, unknown, unknown>;

    /**
     * [loadFontFile] runs the script at a path under [fontFolder] before it
     * returns. [fontFiles] names the files there are; the characters of any
     * other are drawn as text in the system's font.
     */
    constructor(
        loadFontFile: (path: string) => void,
        fontFolder: string,
        fontFiles: ReadonlySet<string>,
    ) {
        // Before the font is built: MathJax calls itself without end over a
        // character whose file it knows and can't load.
        const knownFiles: object = Reflect.get(fontModule.MathJaxNewcmFont, 'dynamicFiles');
        for (const name of Object.keys(knownFiles)) {
            if (!fontFiles.has(name)) {
                Reflect.deleteProperty(knownFiles, name);
            }
        }
        RegisterHTMLHandler(this._adaptor);
        mathjax.asyncLoad = loadFontFile;
        mathjax.asyncIsSynchronous = true;
        const outputJax = new SVG({
            fontData: fontModule.MathJaxNewcmFont,
            fontCache: 'local',
            dynamicPrefix: fontFolder,
            displayOverflow: 'overflow',
            linebreaks: { inline: false },
        });
        this._mathDocument = mathjax.document('', {
            ...Object.fromEntries([['InputJax', new MathML()], ['OutputJax', outputJax]]),
            compileError: this._throwError.bind(this),
            typesetError: this._throwError.bind(this),
        });
    }

    /**
     * What the font's files expect in the global `MathJax`: the modules they
     * add their glyphs through, at the paths of MathJax's own builds.
     */
    buildGlobal(): object {
        return Object.fromEntries([['_', {
            output: {
                common: Object.fromEntries([['Direction', directionModule]]),
                fonts: {
                    'mathjax-newcm': Object.fromEntries([['svg_ts', fontModule]]),
                },
            },
        }]]);
    }

    /** The drawing of [source], a `math` element as text; null when MathJax can't read it. */
    drawFormula(source: string): FormulaDrawingEntity | null {
        try {
            const container = this._mathDocument.convert(source) as LiteElement;
            const svg = this._adaptor.tags(container, 'svg')[0];
            const markup = this._adaptor.serializeXML(svg);
            if (markup.includes(ERROR_NODE)) {
                return null;
            }
            this._adaptor.removeAttribute(svg, 'style');
            const [, , width] = this._readViewBox(svg);
            this._addRoom(svg);
            const [, top, , height] = this._readViewBox(svg);
            const colors = this._buildColors(svg);
            return new FormulaDrawingEntity(
                this._serialize(svg),
                width / UNITS_PER_EM,
                height / UNITS_PER_EM,
                (top + height) / UNITS_PER_EM,
                colors === null ? null : this._serialize(colors),
            );
        } catch {
            // No book text in the log: MathJax's message may quote the formula.
            console.warn('[Formula] MathJax could not read a formula');
            return null;
        }
    }

    /** Adds the bleed at both sides of [svg], and the room above and below. */
    private _addRoom(svg: LiteElement): void {
        const bleed = FORMULA_DRAWING_BLEED * UNITS_PER_EM;
        const [x, y, width, height] = this._readViewBox(svg);
        const wholeWidth = width + 2 * bleed;
        const above = ROOM_ABOVE * UNITS_PER_EM;
        const wholeHeight = above + height + ROOM_BELOW * UNITS_PER_EM;
        this._adaptor.setAttribute(svg, 'viewBox', [x - bleed, y - above, wholeWidth, wholeHeight].join(' '));
        this._adaptor.setAttribute(svg, 'width', `${wholeWidth / UNITS_PER_EM}em`);
        this._adaptor.setAttribute(svg, 'height', `${wholeHeight / UNITS_PER_EM}em`);
    }

    /**
     * The colours the book gives parts of [svg], as a picture to lie behind
     * it, painted where [svg] is: nothing where a part takes the text's
     * colour. Null when no part has a colour of its own.
     *
     * From the bottom: the coloured glyphs, a little fatter, so that no text
     * colour shows at their edges; the backgrounds, with the glyphs in the
     * text's colour cut out; and the coloured glyphs.
     */
    private _buildColors(svg: LiteElement): LiteElement | null {
        if (this._listColored(svg).length === 0 && this._listBackgrounds(svg).length === 0) {
            return null;
        }
        const [x, y, width, height] = this._readViewBox(svg);
        const box = {
            x, y, width, height,
        };
        const bleed = this._buildLayer(svg, 'none', true);
        this._adaptor.setAttribute(bleed, 'stroke-width', `${COLOR_BLEED}`);
        const picture = this._adaptor.clone(svg);
        const drawing = this._findDrawing(picture);
        this._adaptor.replace(this._adaptor.node('g', {}, [
            this._adaptor.node('mask', { id: 'text', maskUnits: 'userSpaceOnUse', ...box }, [
                this._adaptor.node('rect', { fill: 'white', ...box }),
                this._buildLayer(svg, 'black', false),
            ]),
            bleed,
            this._adaptor.node('g', { mask: 'url(#text)' }, [this._buildBackgroundLayer(svg)]),
            this._buildLayer(svg, 'none', true),
        ]), drawing);
        return picture;
    }

    /** The glyphs of [svg]: those of no colour in [textColor], the others when [isColored]. */
    private _buildLayer(svg: LiteElement, textColor: string, isColored: boolean): LiteElement {
        const layer = this._adaptor.clone(this._findDrawing(svg));
        if (!isColored) {
            this._listColored(layer).forEach((part) => this._paint(part, 'none'));
        }
        // Last: the group itself would count as a coloured part from here on.
        this._paint(layer, textColor);
        this._listBackgrounds(layer).forEach((rect) => this._adaptor.remove(rect));
        return layer;
    }

    private _buildBackgroundLayer(svg: LiteElement): LiteElement {
        const layer = this._adaptor.clone(this._findDrawing(svg));
        [layer, ...this._listColored(layer)].forEach((part) => this._paint(part, 'none'));
        this._listBackgrounds(layer).forEach((rect) => {
            this._paint(rect, this._adaptor.getAttribute(rect, 'fill'));
            this._adaptor.setAttribute(rect, 'stroke-width', `${COLOR_BLEED}`);
        });
        return layer;
    }

    /** The one group that holds everything [svg] paints; its glyphs' shapes are beside it. */
    private _findDrawing(svg: LiteElement): LiteElement {
        return this._adaptor.childNodes(svg)
            .find((child) => this._adaptor.kind(child) === 'g') as LiteElement;
    }

    private _listColored(root: LiteElement): LiteElement[] {
        return this._adaptor.tags(root, 'g').filter((part) => {
            const fill = this._adaptor.getAttribute(part, 'fill') ?? TEXT_COLOR;
            return fill !== TEXT_COLOR && fill !== 'none';
        });
    }

    private _listBackgrounds(root: LiteElement): LiteElement[] {
        return this._adaptor.tags(root, 'rect')
            .filter((rect) => this._adaptor.hasAttribute(rect, BACKGROUND_ATTRIBUTE));
    }

    private _paint(part: LiteElement, color: string): void {
        this._adaptor.setAttribute(part, 'fill', color);
        this._adaptor.setAttribute(part, 'stroke', color);
    }

    private _readViewBox(svg: LiteElement): number[] {
        return this._adaptor.getAttribute(svg, 'viewBox').split(' ').map(Number);
    }

    private _serialize(svg: LiteElement): string {
        return this._adaptor.serializeXML(svg).replace(DATA_ATTRIBUTES, '');
    }

    private _throwError(_mathDocument: unknown, _formula: unknown, error: Error): never {
        throw error;
    }
}
