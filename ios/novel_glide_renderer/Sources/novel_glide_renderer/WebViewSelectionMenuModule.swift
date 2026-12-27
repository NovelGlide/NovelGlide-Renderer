import Flutter
import Foundation
import ObjectiveC
import UIKit
import WebKit
import webview_flutter_wkwebview

/// Takes "Copy Link with Highlight" out of a `webview_flutter` WKWebView's text
/// selection menu over the `novel_glide_renderer/webview_selection_menu`
/// MethodChannel. Every other item stays as the system made it.
///
/// WebKit adds the item (from iOS 18.2) on any page served over http, which the
/// renderer's page is. A book's section is a `srcdoc` iframe inside that page,
/// so the link it copies opens nothing.
///
/// `canPerformAction` never sees the item: WKWebView inserts it itself in
/// `buildMenu(with:)`. The webview plugin makes the WKWebView from an internal
/// subclass of its own, so this can't subclass it, and adds a `buildMenu(with:)`
/// override to that class at runtime instead. Only the web views named over the
/// channel are filtered.
///
/// `NovelGlideRendererPlugin.register(with:)` calls `register(with:)` once per launch;
/// AFTER `GeneratedPluginRegistrant.register` has published
/// `WebViewFlutterPlugin`, like `WebViewSnapshotDataSourceImpl`.
final class WebViewSelectionMenuModule {
  private typealias BuildMenuFunction = @convention(c) (WKWebView, Selector, UIMenuBuilder) -> Void
  private typealias BuildMenuBlock = @convention(block) (WKWebView, UIMenuBuilder) -> Void

  /// The identifier WebKit gives the item (`WKContentViewInteraction.mm`).
  private static let copyLinkIdentifier = UIAction.Identifier("WKActionScrollToTextFragmentGeneration")

  // The override lives on the class for the rest of the process, so what it
  // reads can't belong to one engine's module.
  private static let filteredWebViews = NSHashTable<WKWebView>.weakObjects()
  private static var overriddenClasses = Set<ObjectIdentifier>()

  private let channelName = "novel_glide_renderer/webview_selection_menu"
  private var pluginRegistrar: FlutterPluginRegistrar?

  func register(with registrar: FlutterPluginRegistrar) {
    pluginRegistrar = registrar
    let channel = FlutterMethodChannel(
      name: channelName,
      binaryMessenger: registrar.messenger()
    )
    channel.setMethodCallHandler { [weak self] call, result in
      guard call.method == "hideCopyLinkWithHighlight" else {
        result(FlutterMethodNotImplemented)
        return
      }
      guard let args = call.arguments as? [String: Any],
            let identifier = args["identifier"] as? Int else {
        result(FlutterError(
          code: "SELECTION_MENU_BAD_ARGS",
          message: "hideCopyLinkWithHighlight requires an int 'identifier' argument",
          details: nil
        ))
        return
      }
      guard let self = self,
            let registrar = self.pluginRegistrar,
            let webView = FWFWebViewFlutterWKWebViewExternalAPI.webView(
              forIdentifier: Int64(identifier),
              withPluginRegistrar: registrar
            ) else {
        result(FlutterError(
          code: "SELECTION_MENU_NO_WEBVIEW",
          message: "no WKWebView for the given identifier",
          details: nil
        ))
        return
      }
      guard Self.overrideBuildMenu(of: webView) else {
        result(FlutterError(
          code: "SELECTION_MENU_NO_OVERRIDE",
          message: "the web view's class can't take a buildMenu override",
          details: nil
        ))
        return
      }

      Self.filteredWebViews.add(webView)
      result(nil)
    }
  }

  /// Adds the filtering `buildMenu(with:)` to [webView]'s class, once. False
  /// when the class already has one of its own, which is left alone, or is
  /// WKWebView itself.
  private static func overrideBuildMenu(of webView: WKWebView) -> Bool {
    // `classForCoder` is the class as written; the object's real class is a
    // generated one while anything observes the web view through KVO.
    let webViewClass: AnyClass = webView.classForCoder
    if overriddenClasses.contains(ObjectIdentifier(webViewClass)) {
      return true
    }

    let selector = #selector(UIResponder.buildMenu(with:))
    guard webViewClass != WKWebView.self,
          let method = class_getInstanceMethod(webViewClass, selector),
          let inherited = class_getMethodImplementation(webViewClass, selector) else {
      return false
    }
    let buildInheritedMenu = unsafeBitCast(inherited, to: BuildMenuFunction.self)
    let buildFilteredMenu: BuildMenuBlock = { webView, builder in
      buildInheritedMenu(webView, selector, builder)
      if filteredWebViews.contains(webView) {
        removeCopyLink(from: builder)
      }
    }

    // Fails, and changes nothing, when the class has its own `buildMenu`.
    let isAdded = class_addMethod(
      webViewClass,
      selector,
      imp_implementationWithBlock(buildFilteredMenu),
      method_getTypeEncoding(method)
    )
    if isAdded {
      overriddenClasses.insert(ObjectIdentifier(webViewClass))
    }
    return isAdded
  }

  private static func removeCopyLink(from builder: UIMenuBuilder) {
    guard let root = builder.menu(for: .root),
          let parent = findCopyLinkParent(in: root) else {
      return
    }
    builder.replaceChildren(ofMenu: parent.identifier) { children in
      children.filter { !isCopyLink($0) }
    }
  }

  /// The menu that holds the item: WebKit wraps it in an inline menu whose
  /// identifier is generated, so it can only be found by what is in it.
  private static func findCopyLinkParent(in menu: UIMenu) -> UIMenu? {
    if menu.children.contains(where: isCopyLink) {
      return menu
    }
    for case let submenu as UIMenu in menu.children {
      if let parent = findCopyLinkParent(in: submenu) {
        return parent
      }
    }
    return nil
  }

  private static func isCopyLink(_ element: UIMenuElement) -> Bool {
    return (element as? UIAction)?.identifier == copyLinkIdentifier
  }
}
