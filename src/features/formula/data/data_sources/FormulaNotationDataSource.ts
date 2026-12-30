const MATHML_NAMESPACE = 'http://www.w3.org/1998/Math/MathML';

/** Other forms of the same formula (TeX, Content MathML), which no one sees. */
const ANNOTATION_SELECTOR = 'annotation, annotation-xml';

/** The form that says how a formula looks, noted beside one that says what it means. */
const PRESENTATION_SELECTOR = [
    ':scope > annotation-xml[encoding="MathML-Presentation"]',
    ':scope > annotation-xml[encoding="application/mathml-presentation+xml"]',
].join();

/** The elements of Content MathML that a formula's meaning starts with. */
const CONTENT_ELEMENTS = new Set(['apply', 'bind', 'ci', 'cn', 'csymbol', 'cerror', 'piecewise', 'set', 'list', 'vector', 'matrix', 'interval', 'lambda']);

/** The elements that show nothing by themselves. */
const BLANK_ELEMENTS = new Set(['mtd', 'mrow', 'mstyle', 'mspace']);

/** The elements that hold a formula's one table without changing how it looks. */
const WRAPPER_ELEMENTS = new Set(['math', 'mrow', 'mstyle', 'semantics']);

/** What makes a table show its blank parts, or puts a cell over several columns. */
const FIXED_TABLE_SELECTOR = [
    '[frame]:not([frame="none"])', '[columnlines*="solid"]', '[columnlines*="dashed"]',
    '[mathbackground]', '[columnspan]', '[rowspan]', '[style*="background"]',
].join();

/**
 * Writes what MathJax can't draw in a formula as something it can, looking as
 * the book means it. The columns of `mstack` and `mlongdiv` are
 * `FormulaElementaryMathDataSource`'s.
 */
export class FormulaNotationDataSource {
    /** Rewrites [root], a copy of a formula. */
    rewrite(root: Element): void {
        this._mergeCdata(root);
        this._showPresentations(root);
        root.querySelectorAll(ANNOTATION_SELECTOR).forEach((annotation) => annotation.remove());
        this._replaceActions(root);
        this._replaceImages(root);
        this._replaceErrors(root);
        this._unwrapHtml(root);
        Array.from(root.querySelectorAll('mtable'))
            .filter((table) => table.querySelector(':scope > mlabeledtr') !== null)
            .forEach((table) => this._writeLabelsAsColumn(table));
        // MathJax knows no page, and would take a share of a width of its own.
        root.querySelectorAll('mtable[width$="%"]').forEach((table) => table.removeAttribute('width'));
        this._trimBlankEnd(root);
    }

    /**
     * Takes the blank columns off the end of a formula that is one table, and the
     * space after its last one. TeX converters leave them where a label could go,
     * and a formula too wide for the page would shrink to make room for them.
     */
    private _trimBlankEnd(root: Element): void {
        const table = this._findWholeTable(root);
        if (table?.parentElement!.querySelector(FIXED_TABLE_SELECTOR) !== null) {
            return;
        }
        const rows = Array.from(table.children);
        const columnCount = Math.max(0, ...rows.map((row) => this._countShownColumns(row)));
        for (const row of rows) {
            const cells = Array.from(row.children);
            cells.slice(columnCount).forEach((cell) => cell.remove());
            const last = cells[columnCount - 1];
            // At the end of a cell that isn't set to the left, the space moves the row.
            if (last !== undefined && (rows.length === 1 || this._isSetLeft(last))) {
                this._trimSpace(last);
            }
        }
    }

    /** The one table [root] is, or null for any other formula. */
    private _findWholeTable(root: Element): Element | null {
        let element = root;
        while (WRAPPER_ELEMENTS.has(element.localName) && element.childElementCount === 1) {
            element = element.firstElementChild!;
        }
        return element.localName === 'mtable' ? element : null;
    }

    /** How many columns of [row] there are up to the last one that shows something. */
    private _countShownColumns(row: Element): number {
        return Array.from(row.children).reduce(
            (count, cell, index) => (this._isBlank(cell) ? count : index + 1),
            0,
        );
    }

    private _isBlank(element: Element): boolean {
        return element.textContent!.trim() === ''
            && [element, ...Array.from(element.querySelectorAll('*'))]
                .every(({ localName }) => BLANK_ELEMENTS.has(localName));
    }

    /** Whether what is in [cell] starts at its left, as it, its row or its table says. */
    private _isSetLeft(cell: Element): boolean {
        return cell.closest('[columnalign]')?.getAttribute('columnalign') === 'left';
    }

    private _trimSpace(cell: Element): void {
        while (cell.lastElementChild?.localName === 'mspace') {
            cell.lastElementChild.remove();
        }
    }

    /** MathJax passes over `<![CDATA[…]]>`: its text as plain text. */
    private _mergeCdata(root: Element): void {
        for (const element of [root, ...Array.from(root.querySelectorAll('*'))]) {
            Array.from(element.childNodes)
                .filter((node) => node.nodeType === Node.CDATA_SECTION_NODE)
                .forEach((node) => node.replaceWith(node.textContent!));
        }
    }

    /** `semantics` that leads with the meaning shows the form noted beside it. */
    private _showPresentations(root: Element): void {
        for (const semantics of Array.from(root.querySelectorAll('semantics'))) {
            const presentation = semantics.querySelector(PRESENTATION_SELECTOR);
            const shown = semantics.firstElementChild!;
            if (presentation !== null && CONTENT_ELEMENTS.has(shown.localName)) {
                shown.replaceWith(this._create('mrow', Array.from(presentation.childNodes)));
            }
        }
    }

    /** `maction` shows one of its children; no tap on the picture could show another. */
    private _replaceActions(root: Element): void {
        // An action in another is still found where it was put.
        for (const action of Array.from(root.querySelectorAll('maction'))) {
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
