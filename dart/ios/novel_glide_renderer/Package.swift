// swift-tools-version: 5.9
import PackageDescription

// Module name `novel_glide_renderer` (the package name): GeneratedPluginRegistrant
// falls back to `@import novel_glide_renderer;`. The product is the dashed
// `novel-glide-renderer` (flutter_tools swift_package_manager.dart).
let package = Package(
  name: "novel_glide_renderer",
  platforms: [.iOS("13.0")],
  products: [
    .library(name: "novel-glide-renderer", targets: ["novel_glide_renderer"])
  ],
  dependencies: [
    .package(name: "webview_flutter_wkwebview", path: "../webview_flutter_wkwebview")
  ],
  targets: [
    .target(
      name: "novel_glide_renderer",
      dependencies: [
        .product(name: "webview-flutter-wkwebview", package: "webview_flutter_wkwebview")
      ]
    )
  ]
)
