/**
 * The `window.appApi` Flutter injects into the WebView with
 * `addJavaScriptChannel`: [postMessage] hands one JSON message to Dart.
 */
export interface FlutterAppApi {
    postMessage(message: string): void;
}
