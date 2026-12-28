/// The effective reader layout sent to the WebView renderer.
///
/// `PageLayoutMode` is the user's *preference* (including `auto`); the Cubit
/// resolves it against `WindowSize` into [ReaderSpreadModeEnum], which is the binary
/// value the renderer needs.
enum ReaderSpreadModeEnum { single, spread }
