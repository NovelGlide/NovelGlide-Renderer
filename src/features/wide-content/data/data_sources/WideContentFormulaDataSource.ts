const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** A picture as a drawn formula's style holds it. */
const PICTURE_URL = /^url\("data:image\/svg\+xml,([^"]*)"\)$/;

/** What the host lays a drawing out by, in `em` of the text around it. */
const SIZE_NAMES = ['width', 'height', 'depth', 'bleed'];

/**
 * Reads the drawing `features/formula/` put on a `math` element: the variables
 * `book-content.sass` draws it by.
 */
export class WideContentFormulaDataSource {
    /**
     * An element of [copyDoc] that says how to draw [formula]: a `span` with the
     * drawing's sizes and its pictures, `image` to be painted in the text's colour
     * and, for a formula with colours of its own, `colors` to go over it.
     */
    buildCopy(formula: MathMLElement, copyDoc: Document): Element {
        const copy = copyDoc.createElement('span');
        SIZE_NAMES.forEach((name) => {
            copy.setAttribute(`data-formula-${name}`, `${parseFloat(this._readVariable(formula, name))}`);
        });
        ['image', 'colors'].forEach((name) => {
            const picture = PICTURE_URL.exec(this._readVariable(formula, name));
            if (picture !== null) {
                copy.setAttribute(
                    `data-formula-${name}`,
                    this._flattenPicture(decodeURIComponent(picture[1])),
                );
            }
        });
        return copy;
    }

    private _readVariable(formula: MathMLElement, name: string): string {
        return formula.style.getPropertyValue(`--reader-formula-${name}`).trim();
    }

    /**
     * [svg] with each `svg` inside it (a stretched bracket, a long bar) as a
     * group that draws the same: the host's renderer leaves an inner one out.
     */
    private _flattenPicture(svg: string): string {
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
        Array.from(doc.documentElement.querySelectorAll('svg')).forEach((inner, index) => {
            inner.replaceWith(this._buildGroup(inner, `inner-${index}`));
        });
        return new XMLSerializer().serializeToString(doc);
    }

    /** A group that draws what [inner] does, cut off at its edges by the clip [clipId]. */
    private _buildGroup(inner: Element, clipId: string): Element {
        const doc = inner.ownerDocument;
        const [left, top, width, height] = inner.getAttribute('viewBox')!.split(' ').map(Number);
        const edges = doc.createElementNS(SVG_NAMESPACE, 'rect');
        Object.entries({
            x: left, y: top, width, height,
        }).forEach(([name, value]) => edges.setAttribute(name, `${value}`));
        const clip = doc.createElementNS(SVG_NAMESPACE, 'clipPath');
        clip.id = clipId;
        clip.append(edges);

        const group = doc.createElementNS(SVG_NAMESPACE, 'g');
        const scaleX = this._readNumber(inner, 'width') / width;
        const scaleY = this._readNumber(inner, 'height') / height;
        group.setAttribute('transform', [
            `translate(${this._readNumber(inner, 'x')},${this._readNumber(inner, 'y')})`,
            `scale(${scaleX},${scaleY})`,
            `translate(${-left},${-top})`,
        ].join(' '));
        group.setAttribute('clip-path', `url(#${clipId})`);
        doc.documentElement.prepend(clip);
        group.append(...Array.from(inner.childNodes));
        return group;
    }

    private _readNumber(element: Element, name: string): number {
        return Number(element.getAttribute(name));
    }
}
