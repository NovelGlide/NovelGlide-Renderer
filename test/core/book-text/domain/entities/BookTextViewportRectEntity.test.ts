import { BookTextViewportRectEntity } from '@src/core/book-text/domain/entities/BookTextViewportRectEntity';

/**
 * `BookTextViewportRectEntity.splitAroundInRows` and `splitAroundInColumns`
 * (`src/core/book-text/domain/entities/BookTextViewportRectEntity.ts`): the part of a box outside
 * another rect, as at most four boxes. In rows, a band above and a band
 * below, each the box's full width, and a piece left and a piece right
 * between them; in columns, a band left and a band right, each the box's
 * full height, and a piece above and a piece below between them. The
 * read-aloud mark cuts a ruby reading, a picture or a reading the reading aid
 * draws beside the text out of each box it inverts this way:
 * in rows across a horizontal page, in columns down a vertical one, so the
 * whole-length bands run along the line.
 */

/** A box as [left, top, right, bottom]. */
type BoxEdges = [number, number, number, number];

/** The box every case splits: 100 × 100 at the frame's top left. */
const BOX = new BookTextViewportRectEntity(0, 0, 100, 100);

/** A rect over the frame from [edges], as a client rect gives one. */
function createClientRect(edges: BoxEdges): DOMRect {
    const [left, top, right, bottom] = edges;
    return new DOMRect(left, top, right - left, bottom - top);
}

/** [pieces] as edges, top to bottom then left to right. */
function readSortedEdges(pieces: readonly BookTextViewportRectEntity[]): BoxEdges[] {
    return pieces
        .map((piece): BoxEdges => [piece.left, piece.top, piece.right, piece.bottom])
        .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** The pieces [BOX] splits into in rows around [edges]. */
function splitBoxAroundInRows(edges: BoxEdges): BoxEdges[] {
    return readSortedEdges(BOX.splitAroundInRows(createClientRect(edges)));
}

/** The pieces [BOX] splits into in columns around [edges]. */
function splitBoxAroundInColumns(edges: BoxEdges): BoxEdges[] {
    return readSortedEdges(BOX.splitAroundInColumns(createClientRect(edges)));
}

/** How much of the frame [pieces] cover, an overlap of two counted twice. */
function measureArea(pieces: readonly BoxEdges[]): number {
    return pieces.reduce((sum, [left, top, right, bottom]) => sum + (right - left) * (bottom - top), 0);
}

/** Whether no two of [pieces] overlap in any area. */
function isEveryPieceApart(pieces: readonly BoxEdges[]): boolean {
    return pieces.every(([left, top, right, bottom], index) => pieces.slice(index + 1).every(
        ([otherLeft, otherTop, otherRight, otherBottom]) => Math.min(right, otherRight) <= Math.max(left, otherLeft)
            || Math.min(bottom, otherBottom) <= Math.max(top, otherTop),
    ));
}

describe('BookTextViewportRectEntity.splitAroundInRows', () => {
    it('a rect that does not meet the box: the box alone', () => {
        expect(splitBoxAroundInRows([200, 200, 250, 250])).toEqual([[0, 0, 100, 100]]);
    });

    it('a rect inside the box: four pieces, the band above, left, right and the band below, '
        + 'covering the box less the rect and not overlapping', () => {
        const pieces = splitBoxAroundInRows([20, 30, 60, 70]);

        expect(pieces).toEqual([
            [0, 0, 100, 30],
            [0, 30, 20, 70],
            [60, 30, 100, 70],
            [0, 70, 100, 100],
        ]);
        expect(measureArea(pieces)).toBe(100 * 100 - 40 * 40);
    });

    it.each([
        ['the top half, across the whole width', [-10, -10, 110, 50], [[0, 50, 100, 100]]],
        ['the left half, top to bottom', [-10, -10, 50, 110], [[50, 0, 100, 100]]],
        ['the right edge', [90, -10, 110, 110], [[0, 0, 90, 100]]],
        ['the top left quarter', [-10, -10, 50, 50], [[50, 0, 100, 50], [0, 50, 100, 100]]],
        ['the whole box', [-10, -10, 110, 110], []],
    ] as Array<[string, BoxEdges, BoxEdges[]]>)('a rect over %s: what is left of the box', (_, edges, expected) => {
        expect(splitBoxAroundInRows(edges)).toEqual(expected);
    });

    it.each([
        ['right', [100, 0, 150, 100]],
        ['top', [0, -50, 100, 0]],
    ] as Array<[string, BoxEdges]>)('a rect touching the box\'s %s edge, meeting it in no area: the box alone',
        (_, edges) => {
            expect(splitBoxAroundInRows(edges)).toEqual([[0, 0, 100, 100]]);
        });
});

describe('BookTextViewportRectEntity.splitAroundInColumns', () => {
    it('a rect that does not meet the box: the box alone', () => {
        expect(splitBoxAroundInColumns([200, 200, 250, 250])).toEqual([[0, 0, 100, 100]]);
    });

    it('a rect inside the box: four pieces, the band left and the band right, each the box\'s '
        + 'full height, and the pieces above and below between them, covering the box less the rect and not '
        + 'overlapping', () => {
        const pieces = splitBoxAroundInColumns([20, 30, 60, 70]);

        expect(pieces).toEqual([
            [0, 0, 20, 100],
            [20, 0, 60, 30],
            [60, 0, 100, 100],
            [20, 70, 60, 100],
        ]);
        expect(measureArea(pieces)).toBe(100 * 100 - 40 * 40);
        expect(isEveryPieceApart(pieces)).toBe(true);
    });

    it.each([
        ['the top half, across the whole width', [-10, -10, 110, 50], [[0, 50, 100, 100]]],
        ['the left half, top to bottom', [-10, -10, 50, 110], [[50, 0, 100, 100]]],
        ['the bottom edge', [-10, 90, 110, 110], [[0, 0, 100, 90]]],
        ['the top left quarter', [-10, -10, 50, 50], [[50, 0, 100, 100], [0, 50, 50, 100]]],
        ['the whole box', [-10, -10, 110, 110], []],
    ] as Array<[string, BoxEdges, BoxEdges[]]>)('a rect over %s: what is left of the box',
        (_, edges, expected) => {
            expect(splitBoxAroundInColumns(edges)).toEqual(expected);
        });

    it.each([
        ['right', [100, 0, 150, 100]],
        ['bottom', [0, 100, 100, 150]],
    ] as Array<[string, BoxEdges]>)('a rect touching the box\'s %s edge, meeting it in no area: '
        + 'the box alone', (_, edges) => {
        expect(splitBoxAroundInColumns(edges)).toEqual([[0, 0, 100, 100]]);
    });
});

// The read-aloud mark compares each box with the bounds of every reading the
// reading aid draws before it compares it with any one reading: a box
// the bounds meet only along an edge is left whole, as splitting leaves it.
describe('BookTextViewportRectEntity.hasOverlapWith', () => {
    it('a rect sharing some area with the box: true', () => {
        expect(BOX.hasOverlapWith(createClientRect([90, 90, 150, 150]))).toBe(true);
    });

    it('a rect apart from the box: false', () => {
        expect(BOX.hasOverlapWith(createClientRect([200, 200, 250, 250]))).toBe(false);
    });

    it.each([
        ['right edge', [100, 0, 150, 100]],
        ['bottom edge', [0, 100, 100, 150]],
        ['top left corner', [-50, -50, 0, 0]],
    ] as Array<[string, BoxEdges]>)('a rect touching the box only at its %s: false', (_, edges) => {
        expect(BOX.hasOverlapWith(createClientRect(edges))).toBe(false);
    });
});
