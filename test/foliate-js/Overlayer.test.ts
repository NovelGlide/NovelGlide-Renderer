import { Overlayer } from '@foliate/overlayer.js';

/**
 * How our foliate fork draws a squiggly line (`Overlayer.squiggly` in
 * `foliate-js/overlayer.js`): it stays inside the box of the text it marks,
 * across and in vertical text, so it doesn't run into the ruby beside it.
 */

const BOX = {
    left: 10, right: 30, top: 5, bottom: 205, width: 20, height: 200,
};

/** The corners of the line, from the relative moves of its path. */
function findCorners(writingMode: string): { x: number, y: number }[] {
    const path = Overlayer.squiggly([BOX] as unknown as DOMRectList, { writingMode })
        .querySelector('path')!.getAttribute('d')!;
    const [start, ...moves] = path.slice(1).split('l')
        .map((move) => move.split(' ').map(Number));
    const corners = [{ x: start[0], y: start[1] }];
    for (const [dx, dy] of moves) {
        const last = corners[corners.length - 1];
        corners.push({ x: last.x + dx, y: last.y + dy });
    }
    return corners;
}

describe('a squiggly line', () => {
    it('runs down the right edge of vertical text, inside its box', () => {
        const corners = findCorners('vertical-rl');

        expect(corners[0]).toEqual({ x: 30, y: 5 });
        expect(corners[corners.length - 1].y).toBeCloseTo(205);
        expect(new Set(corners.map(({ x }) => x))).toEqual(new Set([30, 27]));
    });

    it('runs along the bottom of horizontal text, inside its box', () => {
        const corners = findCorners('horizontal-tb');

        expect(corners[0]).toEqual({ x: 10, y: 205 });
        expect(corners[corners.length - 1].x).toBeCloseTo(30);
        expect(new Set(corners.map(({ y }) => y))).toEqual(new Set([205, 202]));
    });
});
