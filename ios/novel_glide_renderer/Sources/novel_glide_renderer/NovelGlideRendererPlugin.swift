import Flutter
import Foundation

public final class NovelGlideRendererPlugin: NSObject, FlutterPlugin {
  private let snapshotMethodCallHandler: WebViewSnapshotMethodCallHandler
  private let scrollLockModule = WebViewScrollLockModule()
  private let selectionMenuModule = WebViewSelectionMenuModule()

  private init(registrar: FlutterPluginRegistrar) {
    snapshotMethodCallHandler = WebViewSnapshotMethodCallHandler(
      messenger: registrar.messenger(),
      dataSource: WebViewSnapshotDataSourceImpl(registrar: registrar)
    )
    super.init()
  }

  public static func register(with registrar: FlutterPluginRegistrar) {
    let instance = NovelGlideRendererPlugin(registrar: registrar)
    instance.scrollLockModule.register(with: registrar)
    instance.selectionMenuModule.register(with: registrar)
    // Keeps the modules alive: the channel handlers hold them weakly.
    registrar.publish(instance)
  }
}
