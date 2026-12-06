/**
 * The `window.appApi` Flutter injects into the WebView: [postMessage] is a
 * spy, which runs [onPost] with the posted message when one is given.
 */
export class FakeAppApi {
    readonly postMessage: jest.Mock;

    constructor(onPost?: (message: string) => void) {
        this.postMessage = jest.fn(onPost);
    }
}
