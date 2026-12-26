/// What the native side is asked of a WebView. The names are the method names
/// on the channel, so the Java and Swift handlers change with them.
enum WebViewSnapshotMethodEnum { waitForPaint, takeSnapshot, releaseSnapshot }
