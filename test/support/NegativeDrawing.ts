import { readFlowedTextUnder, readWithTextFlowing, type FakePageBox } from './FakeLayout';

/**
 * Reading the negative mark a section document shows: an SVG
 * group over the page, filled white and blended by `difference`, holding one
 * path of a closed shape per box of the text it inverts. jsdom composites
 * nothing, so what the reader sees is read from the group: its fill, its
 * blend mode, and the boxes its path closes, mapped back to the characters
 * under them through the fake layout's flowing text.
 */

/** The `fill` values that name white. */
const WHITE_FILLS: ReadonlySet<string> = new Set([
    'white', '#fff', '#ffffff', 'rgb(255, 255, 255)', 'rgb(255,255,255)', '#ffffffff',
]);

/** One closed shape of an SVG path: the box around its points, and the way it winds. */
export class SvgPathShape implements FakePageBox {
    constructor(
        readonly left: number,
        readonly top: number,
        readonly right: number,
        readonly bottom: number,
        /** Twice the area the shape winds around: positive clockwise on the page (y down), negative the other way. */
        readonly signedArea: number,
    ) {}

    get width(): number {
        return this.right - this.left;
    }

    get height(): number {
        return this.bottom - this.top;
    }

    /** The box this shape closes with [inset] taken off each side. */
    shrinkBy(inset: number): SvgPathShape {
        return new SvgPathShape(
            this.left + inset,
            this.top + inset,
            this.right - inset,
            this.bottom - inset,
            this.signedArea,
        );
    }
}

/**
 * How far each box of the negative reaches past the text it inverts, on
 * every side: half the 6 px stroke of page colour the marked text is drawn
 * with, so the stroke is inverted with the glyph.
 */
export const NEGATIVE_MARK_OUTSET_PX = 3;

/** A point a path passes through. */
class SvgPathPoint {
    constructor(readonly x: number, readonly y: number) {}
}

/** The commands and numbers of a path's `d`, in order. */
const PATH_TOKEN = /[MmLlHhVvZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;

/** The shape [points] close, or null for fewer than two points. */
function buildShape(points: readonly SvgPathPoint[]): SvgPathShape | null {
    if (points.length < 2) {
        return null;
    }
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    let signedArea = 0;
    points.forEach((point, index) => {
        const next = points[(index + 1) % points.length];
        signedArea += point.x * next.y - next.x * point.y;
    });
    return new SvgPathShape(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), signedArea);
}

/**
 * The closed shapes of the path data [d], one per subpath, in the order
 * written. Reads the line commands a box is drawn with, absolute and
 * relative: M, L, H, V and Z.
 */
export function readPathShapes(d: string): SvgPathShape[] {
    const tokens = d.match(PATH_TOKEN) ?? [];
    const shapes: SvgPathShape[] = [];
    let points: SvgPathPoint[] = [];
    let x = 0;
    let y = 0;
    let command = '';
    let index = 0;
    function finishShape(): void {
        const shape = buildShape(points);
        if (shape !== null) {
            shapes.push(shape);
        }
        points = [];
    }
    function readNumber(): number {
        const value = Number(tokens[index]);
        index += 1;
        return value;
    }
    while (index < tokens.length) {
        if (/^[A-Za-z]$/.test(tokens[index])) {
            command = tokens[index];
            index += 1;
        }
        const isRelative = command === command.toLowerCase();
        switch (command.toUpperCase()) {
        case 'M':
            finishShape();
            x = readNumber() + (isRelative ? x : 0);
            y = readNumber() + (isRelative ? y : 0);
            points.push(new SvgPathPoint(x, y));
            // Pairs after a move are lines.
            command = isRelative ? 'l' : 'L';
            break;
        case 'L':
            x = readNumber() + (isRelative ? x : 0);
            y = readNumber() + (isRelative ? y : 0);
            points.push(new SvgPathPoint(x, y));
            break;
        case 'H':
            x = readNumber() + (isRelative ? x : 0);
            points.push(new SvgPathPoint(x, y));
            break;
        case 'V':
            y = readNumber() + (isRelative ? y : 0);
            points.push(new SvgPathPoint(x, y));
            break;
        case 'Z': {
            const start = points[0];
            finishShape();
            if (start !== undefined) {
                x = start.x;
                y = start.y;
            }
            command = '';
            break;
        }
        default:
            throw new Error(`a path command the reader does not know: ${command}`);
        }
    }
    finishShape();
    return shapes;
}

/** The shapes every path of [group] closes, in document order. */
export function readNegativeShapes(group: Element): SvgPathShape[] {
    return Array.from(group.querySelectorAll('path'))
        .flatMap((path) => readPathShapes(path.getAttribute('d') ?? ''));
}

/** Whether [group] is filled white, by its attribute or its style. */
export function isFilledWhite(group: Element): boolean {
    const fill = group.getAttribute('fill') ?? (group as SVGElement).style?.fill ?? '';
    return WHITE_FILLS.has(fill.trim().toLowerCase());
}

/** The blend mode [group] is composited with; empty when it sets none. */
export function readBlendMode(group: Element): string {
    const { style } = group as SVGElement;
    return style.mixBlendMode || style.getPropertyValue('mix-blend-mode');
}

/**
 * The characters of [doc] under each shape [draw] returns, drawn with
 * text flowing, in the order the shapes are written. A shape reaches
 * {@link NEGATIVE_MARK_OUTSET_PX} past its text, so the characters are read
 * under the shape with that taken off: the outset would otherwise reach
 * into the characters beside it and the line above.
 */
export function readTextsUnderDrawing(doc: Document, draw: () => Element): string[] {
    return readWithTextFlowing(doc, () => readNegativeShapes(draw())
        .map((shape) => readFlowedTextUnder(doc, shape.shrinkBy(NEGATIVE_MARK_OUTSET_PX))));
}
