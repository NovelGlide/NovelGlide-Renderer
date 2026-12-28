import { FormulaColumnAlignEnum } from '../../domain/entities/FormulaColumnAlignEnum';
import { FormulaColumnRowEntity } from '../../domain/entities/FormulaColumnRowEntity';

const MATHML_NAMESPACE = 'http://www.w3.org/1998/Math/MathML';

/** What may stand on a row or a stack and says how it looks, not where it goes. */
const LOOK_ATTRIBUTES = ['mathcolor', 'mathbackground', 'mathsize', 'style'];

/** Puts a table's first row on the line around it. */
const ALIGN_FIRST_ROW = 'baseline 1';

/**
 * How far the line's character, drawn over a letter, is lowered: to halfway
 * between two rows, or onto the top of the row below, as a division has it.
 */
const LINE_OFFSET = '-0.32em';
const TOP_LINE_OFFSET = '-0.71em';

/** Marks a line of the second kind: how many of the dividend row's first cells it leaves free. */
const TOP_LINE_ATTRIBUTE = 'data-free-cells';

/** The most columns a number in a book can ask for: it may be any number. */
const MAX_COLUMNS = 200;

/**
 * The room above and under a row. MathJax gives every row a letter's height,
 * so the rows next to a line overlap that of the line.
 */
const ROW_SPACING = '0.1em';
const LINE_SPACINGS = ['-0.25em', '-0.25em'];
const TOP_LINE_SPACINGS = ['-0.5em', '-0.16em'];

/** The width of a digit's column, so that no operator among them sets some apart. */
const DIGIT_WIDTH = 0.67;

/** The width of a decimal point's column, whatever else stands in it. */
const POINT_WIDTH = 0.4;

const DEFAULT_CARRY_SIZE = 0.6;

/** The character MathJax stretches to a column's width: the parts of a line join up. */
const LINE_CHARACTER = '\u203e';

/**
 * Writes MathML's elementary math (sums, products and divisions worked out in
 * columns: `mstack`, `mlongdiv`) as `mtable`, which MathJax can draw. MathJax's
 * own extension for this needs an XSLT processor, which browsers are dropping.
 *
 * Every digit gets a column of its own. A row notes how many of its cells
 * stand before the line the stack is aligned on (the decimal point, or an
 * edge), and the table pads each row to match.
 */
export class FormulaElementaryMathDataSource {
    /** Rewrites every column calculation under [root], a copy of a formula. */
    writeAsTables(root: Element): void {
        this._passLookOn(root);
        // From the inside out: a stack may stand in a cell of another.
        for (const element of Array.from(root.querySelectorAll('mstack, mlongdiv')).reverse()) {
            element.replaceWith(element.localName === 'mlongdiv'
                ? this._buildDivision(element)
                : this._buildTable(element, Array.from(element.children)));
        }
    }

    /**
     * The table of [stack], with the rows of [children]. The attributes that
     * place rows are read off [stack] and what is around it.
     */
    private _buildTable(stack: Element, children: readonly Element[]): Element {
        const merged = this._mergeCarries(this._listRows(children, stack, 0));
        const rows = stack.localName === 'mstack'
            ? this._moveOperators(merged)
            : this._placeTopLine(merged);
        const columnsBefore = Math.max(0, ...rows.map((row) => row.cellsBefore ?? 0));
        const columnsAfter = Math.max(0, ...rows
            .map((row) => row.cells.length - (row.cellsBefore ?? 0)));

        const table = this._create('mtable', rows.map((row) => {
            const cells = row.cellsBefore === null
                ? Array.from(
                    { length: columnsBefore + columnsAfter },
                    () => this._buildLineCell(LINE_OFFSET),
                )
                : [
                    ...Array.from(
                        { length: columnsBefore - row.cellsBefore },
                        () => this._create('mtd'),
                    ),
                    ...row.cells,
                ];
            const tr = this._create('mtr', cells);
            this._copyLook(row.source, tr);
            return tr;
        }));
        table.setAttribute('columnspacing', '0');
        table.setAttribute('rowspacing', this._listRowSpacings(rows).join(' '));
        table.setAttribute('align', stack.getAttribute('align') ?? 'axis');
        this._copyLook(stack, table);
        this._joinLines(table);
        return table;
    }

    /** Gives the children of a group its colours and sizes, as the group gets no row. */
    private _passLookOn(root: Element): void {
        // From the outside in: a group may stand in another.
        for (const group of Array.from(root.querySelectorAll('msgroup'))) {
            Array.from(group.children).forEach((child) => LOOK_ATTRIBUTES
                .filter((name) => group.hasAttribute(name) && !child.hasAttribute(name))
                .forEach((name) => child.setAttribute(name, group.getAttribute(name)!)));
        }
    }

    /** [rows] of a division, with the line on top of the dividend over the dividend's cells. */
    private _placeTopLine(rows: readonly FormulaColumnRowEntity[]): FormulaColumnRowEntity[] {
        return rows.map((row, index) => {
            const freeCells = row.source?.getAttribute(TOP_LINE_ATTRIBUTE);
            return freeCells === null || freeCells === undefined
                ? row
                : row.replaceCells(row.cells, rows[index + 1].cellsBefore! - Number(freeCells));
        });
    }

    /**
     * Draws a line's part over a decimal point together with the part before
     * it: a part as narrow as the point would overlap the next, and look
     * darker there. Only after a digit's column, whose width is known.
     */
    private _joinLines(table: Element): void {
        for (const row of Array.from(table.children)) {
            const cells = Array.from(row.children);
            cells.slice(1).forEach((cell, index) => {
                const previous = cells[index];
                if ([previous, cell].every((part) => part.textContent === LINE_CHARACTER)
                    && this._isColumnOf(table, index, DIGIT_WIDTH)
                    && this._isColumnOf(table, index + 1, POINT_WIDTH)) {
                    previous.querySelector('mo')!.setAttribute('minsize', `${DIGIT_WIDTH + POINT_WIDTH}em`);
                    cell.replaceChildren();
                }
            });
        }
    }

    /** Whether all that stands in [table]'s column [index] is [width] em wide, lines aside. */
    private _isColumnOf(table: Element, index: number, width: number): boolean {
        const widths = Array.from(table.children)
            .flatMap((row) => Array.from(row.children[index]?.children ?? []))
            .filter((content) => content.textContent !== LINE_CHARACTER)
            .map((content) => content.getAttribute('width'));
        return widths.length > 0 && widths.every((own) => own === `${width}em`);
    }

    /**
     * [rows] of a sum or a product, with each operator moved one column to the
     * left of the widest number it works on: all those down to the next line.
     * A line that reached the operator still does. A division keeps its signs
     * by their numbers.
     */
    private _moveOperators(
        unmovedRows: readonly FormulaColumnRowEntity[],
    ): FormulaColumnRowEntity[] {
        const operatorIndexes = [...unmovedRows.keys()]
            .filter((index) => this._startsWithOperator(unmovedRows, index));
        const rows = unmovedRows.map((row, index) => (
            operatorIndexes.includes(index) ? this._removeRoomAfterOperator(row) : row
        ));
        const rooms = rows.map((_, index) => (
            operatorIndexes.includes(index) ? this._measureOperatorRoom(rows, index) : 0
        ));
        // The last operator above the row the loop is at.
        let operatorIndex: number | null = null;
        const movedRows: FormulaColumnRowEntity[] = [];
        for (const [index, row] of rows.entries()) {
            if (operatorIndexes.includes(index)) {
                operatorIndex = index;
            }
            if (row.lineSpacings === null) {
                movedRows.push(this._widenRow(row, 1, rooms[index], () => this._create('mtd')));
            } else if (operatorIndex === null
                // Always so for a line across the table, which counts no cells.
                || row.cellsBefore! < unmovedRows[operatorIndex].cellsBefore!) {
                movedRows.push(row);
            } else {
                const operatorColumn = rows[operatorIndex].cellsBefore! + rooms[operatorIndex];
                movedRows.push(this._widenRow(
                    row,
                    0,
                    Math.max(0, operatorColumn - row.cellsBefore!),
                    () => this._buildLineCell(LINE_OFFSET),
                ));
            }
        }
        return movedRows;
    }

    /** [row] without the empty cells a book puts between its operator and its number. */
    private _removeRoomAfterOperator(row: FormulaColumnRowEntity): FormulaColumnRowEntity {
        const room = Math.max(
            0, row.cells.slice(1).findIndex((cell) => cell.firstChild !== null),
        );
        return row.replaceCells(
            [row.cells[0], ...row.cells.slice(room + 1)],
            row.cellsBefore! - room,
        );
    }

    /** How many columns the operator of the row at [index] has to move to the left. */
    private _measureOperatorRoom(rows: readonly FormulaColumnRowEntity[], index: number): number {
        const digitsBefore = this._listNumberRows(rows, index)
            .map((row) => row.cellsBefore! - (this._isOperatorFirst(row) ? 1 : 0));
        return Math.max(...digitsBefore) + 1 - rows[index].cellsBefore!;
    }

    /** [row] with [count] cells more, before the cell at [start]. */
    private _widenRow(
        row: FormulaColumnRowEntity,
        start: number,
        count: number,
        createCell: () => Element,
    ): FormulaColumnRowEntity {
        return row.replaceCells([
            ...row.cells.slice(0, start),
            ...Array.from({ length: count }, createCell),
            ...row.cells.slice(start),
        ], row.cellsBefore! + count);
    }

    /** The rows of numbers between the lines above and below the row at [index]. */
    private _listNumberRows(
        rows: readonly FormulaColumnRowEntity[],
        index: number,
    ): FormulaColumnRowEntity[] {
        const rowsAbove = rows.slice(0, index).reverse();
        const rowsBelow = rows.slice(index);
        return [rowsAbove, rowsBelow].flatMap((side) => {
            const isLine = side.map(({ lineSpacings }) => lineSpacings !== null);
            return side.filter((_, at) => !isLine.slice(0, at + 1).includes(true));
        }).filter(({ carries }) => carries === null);
    }

    /**
     * Whether the row at [index] starts with what it does to the number above
     * it. On the first row, or under a line, a sign is the number's own.
     */
    private _startsWithOperator(rows: readonly FormulaColumnRowEntity[], index: number): boolean {
        const previousRow = rows.slice(0, index).reverse().find(({ carries }) => carries === null);
        return previousRow?.lineSpacings === null
            // Lined up on the left, it stands at the edge already.
            && rows[index].cellsBefore! > 0
            && this._isOperatorFirst(rows[index]);
    }

    private _isOperatorFirst({ cells }: FormulaColumnRowEntity): boolean {
        return cells.length > 1 && cells[0].firstElementChild?.localName === 'mo';
    }

    /** The room between each of [rows] and the next. */
    private _listRowSpacings(rows: readonly FormulaColumnRowEntity[]): string[] {
        return rows.slice(0, -1).map((row, index) => (
            rows[index + 1].lineSpacings?.[0] ?? row.lineSpacings?.[1] ?? ROW_SPACING
        ));
    }

    /** The rows [elements] stand for, moved [position] columns to the left. */
    private _listRows(
        elements: readonly Element[],
        stack: Element,
        position: number,
    ): FormulaColumnRowEntity[] {
        return elements.flatMap((element) => {
            const ownPosition = this._limit(position + this._readInteger(element, 'position'));
            switch (element.localName) {
            case 'msgroup': {
                const shift = this._readInteger(element, 'shift');
                return Array.from(element.children)
                    .flatMap((child, index) => (
                        this._listRows([child], stack, this._limit(ownPosition + index * shift))
                    ));
            }
            case 'msline':
                return [this._buildLine(element, stack, ownPosition)];
            case 'mscarries':
                return [this._buildCarries(element, stack, ownPosition)];
            case 'msrow':
                return [this._buildRow(element, Array.from(element.children), stack, ownPosition)];
            default:
                return [this._buildRow(element, [element], stack, position)];
            }
        });
    }

    private _buildRow(
        source: Element,
        items: readonly Element[],
        stack: Element,
        position: number,
    ): FormulaColumnRowEntity {
        const decimalPoint = stack.closest('[decimalpoint]')?.getAttribute('decimalpoint') ?? '.';
        const cells: Element[] = [];
        // Where the first number has its decimal point, or ends without one.
        let pointAt: number | null = null;
        for (const item of items) {
            if (item.localName === 'mn' && item.childElementCount === 0) {
                const digits = [...item.textContent!.replace(/\s/g, '')];
                const point = digits.indexOf(decimalPoint);
                pointAt ??= cells.length + (point < 0 ? digits.length : point);
                cells.push(...digits.map((digit, index) => (
                    this._buildDigitCell(item, digit, index === point)
                )));
            } else {
                // `none` is an empty column.
                cells.push(this._create(
                    'mtd', item.localName === 'none' ? [] : [item.cloneNode(true)],
                ));
            }
        }
        return new FormulaColumnRowEntity(
            source === items[0] ? null : source,
            cells,
            position + this._countCellsBefore(
                this._readAlign(stack), cells.length, pointAt ?? cells.length,
            ),
        );
    }

    /** A line of `length` columns; one as wide as the table when it names none. */
    private _buildLine(line: Element, stack: Element, position: number): FormulaColumnRowEntity {
        const length = this._readInteger(line, 'length');
        const isOnTop = line.hasAttribute(TOP_LINE_ATTRIBUTE);
        return new FormulaColumnRowEntity(
            line,
            Array.from({ length }, () => (
                this._buildLineCell(isOnTop ? TOP_LINE_OFFSET : LINE_OFFSET)
            )),
            length === 0
                ? null
                : position + this._countCellsBefore(this._readAlign(stack), length, length),
            null,
            isOnTop ? TOP_LINE_SPACINGS : LINE_SPACINGS,
        );
    }

    /** The carries over (or beside) the digits of the next row, one per column. */
    private _buildCarries(
        carries: Element,
        stack: Element,
        position: number,
    ): FormulaColumnRowEntity {
        const items = Array.from(carries.children);
        const size = Number(carries.getAttribute('scriptsizemultiplier') ?? DEFAULT_CARRY_SIZE);
        return new FormulaColumnRowEntity(
            carries,
            items.map((item) => {
                const content = item.localName === 'mscarry' ? Array.from(item.childNodes) : [item];
                const isEmpty = item.localName === 'none'
                    || (item.localName === 'mscarry'
                        && item.querySelector(':scope > :not(none)') === null);
                const cell = this._create('mtd');
                if (!isEmpty) {
                    const small = this._create('mstyle', content.map((node) => node.cloneNode(true)));
                    small.setAttribute('mathsize', `${Math.round(size * 100)}%`);
                    cell.append(small);
                }
                return cell;
            }),
            position + this._countCellsBefore(
                this._readAlign(stack), items.length, items.length,
            ),
            items,
        );
    }

    /**
     * [rows], with what the carries do to the digits of the row under them
     * done: a digit crossed out, a carry in one of its corners or beside it.
     * A carry above keeps its row, and one below gets a row under the digits.
     */
    private _mergeCarries(rows: readonly FormulaColumnRowEntity[]): FormulaColumnRowEntity[] {
        const merged: FormulaColumnRowEntity[] = [];
        let carriesBelow: FormulaColumnRowEntity | null = null;
        for (const [index, row] of rows.entries()) {
            const target = rows.slice(index + 1).find(({ carries }) => carries === null);
            if (row.carries === null || target === undefined) {
                merged.push(row, ...(carriesBelow === null ? [] : [carriesBelow]));
                carriesBelow = null;
            } else {
                const movedCarries = row.replaceCells(
                    this._placeCarries(row, target), row.cellsBefore,
                );
                merged.push(...[row].filter((kept) => this._hasContent(kept)));
                carriesBelow = this._hasContent(movedCarries) ? movedCarries : carriesBelow;
            }
        }
        return merged;
    }

    /**
     * Crosses out the digits of [target] that the carries of [row] say, and
     * moves the carries that don't stand above their digit: to the side of it,
     * or to the cells returned, one per carry, for the row below.
     */
    private _placeCarries(
        row: FormulaColumnRowEntity,
        target: FormulaColumnRowEntity,
    ): Element[] {
        return row.cells.map((cell, column) => {
            const carry = row.carries![column];
            const digit = target.cells[column - row.cellsBefore! + (target.cellsBefore ?? 0)];
            const cellBelow = this._create('mtd');
            this._crossOut(digit, this._readCarryAttribute(carry, 'crossout'));
            const location = this._readCarryAttribute(carry, 'location') ?? 'n';
            if (location === 's') {
                cellBelow.append(...Array.from(cell.childNodes));
            } else if (location !== 'n' && digit !== undefined && cell.firstChild !== null) {
                this._placeBeside(digit, cell, location);
            }
            return cellBelow;
        });
    }

    private _hasContent(row: FormulaColumnRowEntity): boolean {
        return row.cells.some((cell) => cell.firstChild !== null);
    }

    private _crossOut(digit: Element | undefined, crossout: string | null): void {
        if (digit !== undefined && crossout !== null && crossout !== 'none') {
            const crossed = this._create('menclose', Array.from(digit.childNodes));
            crossed.setAttribute('notation', crossout);
            // No wider than the digit, so the column stays in step with the others.
            crossed.setAttribute('data-padding', '0');
            digit.append(crossed);
        }
    }

    /** Moves the carry in [carryCell] to the side or corner [location] of [digit]. */
    private _placeBeside(digit: Element, carryCell: Element, location: string): void {
        const isLeft = location.includes('w');
        // No width of its own: the digits of the column stay in line.
        const carry = this._create('mpadded', Array.from(carryCell.childNodes));
        carry.setAttribute('width', '0');
        if (isLeft) {
            carry.setAttribute('lspace', '-1width');
        }
        const base = this._create('mrow', Array.from(digit.childNodes));
        if (location === 'w' || location === 'e') {
            digit.append(...(isLeft ? [carry, base] : [base, carry]));
            return;
        }
        const scripts = location.startsWith('n')
            ? [this._create('none'), carry]
            : [carry, this._create('none')];
        digit.append(this._create('mmultiscripts', isLeft
            ? [base, this._create('mprescripts'), ...scripts]
            : [base, ...scripts]));
    }

    private _readCarryAttribute(carry: Element, name: string): string | null {
        return carry.getAttribute(name) ?? carry.parentElement!.getAttribute(name);
    }

    /**
     * The division [division]: its divisor, quotient and dividend, then the
     * rows worked out under the dividend, laid out as `longdivstyle` names.
     */
    private _buildDivision(division: Element): Element {
        const [divisor, quotient, dividend, ...steps] = Array.from(division.children);
        if (dividend === undefined) {
            return division.cloneNode(true) as Element;
        }
        const style = division.getAttribute('longdivstyle');
        const table = this._buildTable(division, [
            ...this._listDivisionHead(style, divisor, quotient, dividend),
            ...steps,
        ]);
        switch (style) {
        case 'stackedrightright':
            return this._createBesideTable([
                this._enclose(table, 'right'),
                this._createGap(),
                this._buildSide(divisor, quotient, 'bottom'),
            ]);
        case 'mediumstackedrightright':
            return this._createBesideTable([
                table,
                this._enclose(this._buildSide(divisor, quotient, 'bottom'), 'left'),
            ]);
        case 'shortstackedrightright':
            return this._createBesideTable([
                table,
                this._buildSide(divisor, quotient, 'left bottom'),
            ]);
        case 'stackedleftleft':
            return this._createBesideTable([
                this._buildSide(divisor, quotient, 'bottom'),
                this._createGap(),
                this._enclose(table, 'left'),
            ]);
        case null:
        default:
            return table;
        }
    }

    /** The rows over a division's working: the dividend and what [style] puts around it. */
    private _listDivisionHead(
        style: string | null,
        divisor: Element,
        quotient: Element,
        dividend: Element,
    ): Element[] {
        // One cell however many digits it has, so the dividend's columns are the working's.
        const oneCell = this._create('mrow', [divisor.cloneNode(true)]);
        const { length } = dividend.textContent!.replace(/\s/g, '');
        switch (style) {
        case 'left)(right':
            return [this._createRow([oneCell, ')', dividend, '(', quotient])];
        case 'left/\\right':
            return [this._createRow([
                oneCell,
                '/',
                dividend,
                this._pad(this._createText('mo', '\\'), POINT_WIDTH, -0.05),
                quotient,
            ])];
        case ':right=right':
            return [this._createRow([dividend, ':', oneCell, '=', quotient])];
        case 'stackedrightright':
        case 'mediumstackedrightright':
        case 'shortstackedrightright':
        case 'stackedleftleft':
            return [dividend];
        case 'righttop':
            return [
                quotient,
                this._createTopLine(length, 0),
                this._createRow([
                    dividend,
                    // It stands where the quotient above has its point and decimals.
                    this._pad(this._enclose(oneCell, 'left bottom'), POINT_WIDTH, 0),
                    ...this._createRoom(divisor.textContent!.length + 1),
                ]),
            ];
        case 'stackedleftlinetop':
            return [
                quotient,
                this._createTopLine(length, 1),
                this._createRow([this._enclose(oneCell, 'bottom right'), dividend]),
            ];
        // `lefttop`, also when none is named.
        case null:
        default:
            return [
                quotient,
                this._createTopLine(length + 1, 1),
                this._createRow([
                    oneCell,
                    // Its top at the start of the line.
                    this._pad(this._createText('mo', ')'), 0.5, -0.06),
                    dividend,
                ]),
            ];
        }
    }

    /** [divisor] over [quotient], the way a division with both at one side has them. */
    private _buildSide(divisor: Element, quotient: Element, notation: string): Element {
        return this._create('mtable', [
            this._enclose(divisor, notation),
            quotient,
        ].map((content) => this._create('mtr', [this._create('mtd', [content])])));
    }

    private _enclose(content: Element, notation: string): Element {
        const enclosed = this._create('menclose', [content]);
        enclosed.setAttribute('notation', notation);
        return enclosed;
    }

    /** [parts] side by side; the table among them stands with its first row on the line. */
    private _createBesideTable(parts: readonly Element[]): Element {
        const row = this._create('mrow', parts);
        Array.from(row.querySelectorAll('mtable'))
            .filter((table) => !table.matches('mtable mtable'))
            .forEach((table) => table.setAttribute('align', ALIGN_FIRST_ROW));
        return row;
    }

    /** The room between a line down the table's side and what stands past it. */
    private _createGap(): Element {
        const gap = this._create('mspace');
        gap.setAttribute('width', '0.2em');
        return gap;
    }

    /** A row of [items]: an element as it is, a text as an operator. */
    private _createRow(items: ReadonlyArray<Element | string>): Element {
        return this._create('msrow', items.map((item) => (
            typeof item === 'string' ? this._createText('mo', item) : item
        )));
    }

    /** [count] cells of half an em, for what reaches out of the cell before them. */
    private _createRoom(count: number): Element[] {
        return Array.from({ length: count }, () => {
            const room = this._create('mspace');
            room.setAttribute('width', '0.5em');
            return room;
        });
    }

    /** The line on top of a dividend: [length] columns, past [freeCells] of its row. */
    private _createTopLine(length: number, freeCells: number): Element {
        const line = this._create('msline');
        line.setAttribute('length', `${length}`);
        line.setAttribute(TOP_LINE_ATTRIBUTE, `${freeCells}`);
        return line;
    }

    /** One digit of [number], or its decimal point, looking as [number] says. */
    private _buildDigitCell(number: Element, digit: string, isPoint: boolean): Element {
        const mn = number.cloneNode(false) as Element;
        mn.textContent = digit;
        return this._create('mtd', [
            isPoint ? this._pad(mn, POINT_WIDTH, 0.06) : this._pad(mn, DIGIT_WIDTH, 0.085),
        ]);
    }

    /** [content] in a box [width] em wide, [indent] em in from its left edge. */
    private _pad(content: Element, width: number, indent: number): Element {
        const padded = this._create('mpadded', [content]);
        padded.setAttribute('width', `${width}em`);
        padded.setAttribute('lspace', `${indent}em`);
        return padded;
    }

    private _buildLineCell(offset: string): Element {
        const line = this._createText('mo', LINE_CHARACTER);
        line.setAttribute('stretchy', 'true');
        // Any shorter, and the font has a line of another height. Over a decimal
        // point it runs on under the next part instead.
        line.setAttribute('minsize', `${DIGIT_WIDTH}em`);
        line.setAttribute('lspace', '0');
        line.setAttribute('rspace', '0');
        // Counted narrow, so that a decimal point's column stays so; it stretches all the same.
        const lowered = this._pad(line, POINT_WIDTH, 0);
        lowered.setAttribute('voffset', offset);
        const cell = this._create('mtd', [lowered]);
        cell.setAttribute('columnalign', 'left');
        return cell;
    }

    /**
     * How many of [count] cells stand before the line rows are aligned on.
     * [point] of them stand before the decimal point, or where it would be.
     */
    private _countCellsBefore(
        align: FormulaColumnAlignEnum,
        count: number,
        point: number,
    ): number {
        switch (align) {
        case FormulaColumnAlignEnum.Left:
            return 0;
        case FormulaColumnAlignEnum.Center:
            return Math.round(count / 2);
        case FormulaColumnAlignEnum.Right:
            return count;
        case FormulaColumnAlignEnum.DecimalPoint:
        default:
            return point;
        }
    }

    private _readAlign(stack: Element): FormulaColumnAlignEnum {
        const name = stack.closest('[stackalign]')?.getAttribute('stackalign');
        return Object.values(FormulaColumnAlignEnum).find((align) => `${align}` === name)
            ?? FormulaColumnAlignEnum.DecimalPoint;
    }

    private _readInteger(element: Element, name: string): number {
        return this._limit(Number.parseInt(element.getAttribute(name)!, 10) || 0);
    }

    private _limit(columns: number): number {
        return Math.max(-MAX_COLUMNS, Math.min(MAX_COLUMNS, columns));
    }

    private _copyLook(from: Element | null, to: Element): void {
        for (const name of LOOK_ATTRIBUTES) {
            if (from?.hasAttribute(name)) {
                to.setAttribute(name, from.getAttribute(name)!);
            }
        }
    }

    private _create(name: string, children: readonly Node[] = []): Element {
        const element = document.createElementNS(MATHML_NAMESPACE, name);
        element.append(...children);
        return element;
    }

    private _createText(name: string, text: string): Element {
        const element = this._create(name);
        element.textContent = text;
        return element;
    }
}
