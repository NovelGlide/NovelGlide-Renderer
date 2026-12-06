import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_core_repository.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_highlight_repository.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_snapshot_repository.dart';
import 'package:webview_flutter/webview_flutter.dart';

/// Everything one open book needs to talk to its renderer: the WebView and the
/// repositories over the bridge into it.
///
/// Made by [ReaderBridgeFactory.createBundle], one per book open. The
/// repositories share one WebView channel, so they only work with
/// [webViewController]; the consumer puts that controller in a `WebViewWidget`.
class ReaderBridgeBundle {
  const ReaderBridgeBundle({
    required this.webViewController,
    required this.coreRepository,
    required this.highlightRepository,
    required this.snapshotRepository,
  });

  /// The WebView the renderer runs in.
  final WebViewController webViewController;

  /// Opening the book, navigation, layout, search and every other message
  /// that is not a highlight or a snapshot.
  final ReaderCoreRepository coreRepository;

  /// Drawing the user's highlights and hearing which one was tapped.
  final ReaderHighlightRepository highlightRepository;

  /// Capturing the visible page as an image, for the iOS page-turn animation.
  final ReaderSnapshotRepository snapshotRepository;
}
