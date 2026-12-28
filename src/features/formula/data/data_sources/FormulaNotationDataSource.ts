const MATHML_NAMESPACE = 'http://www.w3.org/1998/Math/MathML';

/** Other forms of the same formula (TeX, Content MathML), which no one sees. */
const ANNOTATION_SELECTOR = 'annotation, annotation-xml';

/**
 * Writes what MathJax can't draw in a formula as something it can, looking as
 * the book means it. The columns of `mstack` and `mlongdiv` are
 * `FormulaElementaryMathDataSource`'s.
 */
export class FormulaNotationDataSource {
    /** Rewrites [root], a copy of a formula. */
    rewrite(root: Element): void {
        root.querySelectorAll(ANNOTATION_SELECTOR).forEach((annotation) => annotation.remove());
        this._replaceActions(root);
        this._replaceImages(root);
        this._replaceErrors(root);
        this._unwrapHtml(root);
        Array.from(root.querySelectorAll('mtable'))
            .filter((table) => table.querySelector(':scope > mlabeledtr') !== null)
            .forEach((table) => this._writeLabelsAsColumn(table));
    }

    /** `maction` shows one of its children; no tap on the picture could show another. */
    private _replaceActions(root: Element): void {
        // From the inside out: an action may stand in another.
        for (const action of Array.from(root.querySelectorAll('maction')).reverse()) {
            const selection = Number(action.getAttribute('selection') ?? 1);
            const shown = action.children[selection - 1] ?? action.firstElementChild;
            action.replaceWith(...[shown].filter((child) => child !== null));
        }
    }

    /** `mglyph` is a picture in a file, which an SVG image can't load: its text instead. */
    private _replaceImages(root: Element): void {
        for (const image of Array.from(root.querySelectorAll('mglyph'))) {
            image.replaceWith(image.getAttribute('alt') ?? '');
        }
    }

    /** `merror` in a book is what its author wrote; MathJax's own is how it says it failed. */
    private _replaceErrors(root: Element): void {
        for (const error of Array.from(root.querySelectorAll('merror'))) {
            error.replaceWith(this._create('mrow', Array.from(error.childNodes)));
        }
    }

    /** MathJax takes no HTML inside a formula: `<mtext>if <em>x</em></mtext>`. */
    private _unwrapHtml(root: Element): void {
        for (const element of Array.from(root.querySelectorAll('*'))) {
            if (element.namespaceURI !== MATHML_NAMESPACE) {
                element.replaceWith(...Array.from(element.childNodes));
            }
        }
    }

    /** The labels of [table]'s rows ("(1)"), as a column of their own at the side it names. */
    private _writeLabelsAsColumn(table: Element): void {
        const isLeft = table.getAttribute('side')?.startsWith('left') ?? false;
        const rows = Array.from(table.children);
        const width = Math.max(...rows.map((row) => (
            row.childElementCount - (row.localName === 'mlabeledtr' ? 1 : 0)
        )));
        for (const row of rows) {
            const cells = Array.from(row.children);
            const label = row.localName === 'mlabeledtr' ? cells.shift()! : this._create('mtd');
            const plain = this._create('mtr', isLeft ? [label, ...cells] : [
                ...cells,
                ...Array.from({ length: width - cells.length }, () => this._create('mtd')),
                label,
            ]);
            for (const { name, value } of Array.from(row.attributes)) {
                plain.setAttribute(name, value);
            }
            row.replaceWith(plain);
        }
    }

    private _create(name: string, children: readonly Node[] = []): Element {
        const element = document.createElementNS(MATHML_NAMESPACE, name);
        element.append(...children);
        return element;
    }
}
