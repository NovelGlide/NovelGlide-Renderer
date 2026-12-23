import Flutter
import Foundation

public final class NovelGlideRendererPlugin: NSObject, FlutterPlugin {
  private let snapshotModule = WebViewSnapshotModule()
  private let scrollLockModule = WebViewScrollLockModule()
  private let selectionMenuModule = WebViewSelectionMenuModule()

  public static func register(with registrar: FlutterPluginRegistrar) {
    let instance = NovelGlideRendererPlugin()
    instance.snapshotModule.register(with: registrar)
    instance.scrollLockModule.register(with: registrar)
    instance.selectionMenuModule.register(with: registrar)
    // Keeps the modules alive: the channel handlers hold them weakly.
    registrar.publish(instance)
  }
}
