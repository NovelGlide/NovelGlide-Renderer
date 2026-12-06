/** An overlayer that draws nothing and lets a test see what it was asked: a spy for each call. */
export class SpyOverlayer {
    readonly add = jest.fn();
    readonly remove = jest.fn();
    readonly redraw = jest.fn();
}
