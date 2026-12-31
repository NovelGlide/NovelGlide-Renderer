/** An overlayer that draws nothing and lets a test see what it was asked: a spy for each call. */
export class SpyOverlayer {
    /** What foliate draws the marks in; empty here. */
    readonly element = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

    readonly add = jest.fn();
    readonly remove = jest.fn();
    readonly redraw = jest.fn();
}
