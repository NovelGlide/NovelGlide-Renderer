import 'package:novel_glide_renderer/src/ios_webview_scroll_lock/ios_webview_scroll_lock_data_source_impl.dart';
import 'package:novel_glide_renderer/src/ios_webview_selection_menu/ios_webview_selection_menu_data_source_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/impl/reader_webview_data_source_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/reader_book_entry_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_core_webview_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_highlight_webview_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_server_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_snapshot_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_server_repository.dart';
import 'package:novel_glide_renderer/src/reader/reader_bridge_bundle.dart';
import 'package:novel_glide_renderer/src/web_server/data/data_sources/shelf_io_server_impl.dart';
import 'package:novel_glide_renderer/src/web_server/data/repositories/web_server_repository_impl.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_data_source_impl.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_native_api_impl.dart';
import 'package:webview_flutter/webview_flutter.dart';

/// The one entry point to the package: builds the bridge to the renderer.
///
/// Make one for the life of the app and call [createBundle] each time a book
/// opens. The factory owns the local web server and the native channels;
/// the consumer supplies the one thing it alone can do, reading the open
/// book's files, as a [ReaderBookEntryDataSource].
class ReaderBridgeFactory {
  ReaderBridgeFactory(ReaderBookEntryDataSource bookEntryDataSource)
    : _serverRepository = ReaderServerRepositoryImpl(
        WebServerRepositoryImpl(ShelfIoServerImpl()),
        bookEntryDataSource,
      );

  final ReaderServerRepository _serverRepository;
  final WebViewSnapshotDataSourceImpl _snapshotDataSource =
      WebViewSnapshotDataSourceImpl(WebViewSnapshotNativeApiImpl());
  final IosWebViewScrollLockDataSourceImpl _scrollLockDataSource =
      IosWebViewScrollLockDataSourceImpl();
  final IosWebViewSelectionMenuDataSourceImpl _selectionMenuDataSource =
      IosWebViewSelectionMenuDataSourceImpl();

  /// A new bridge for one book open, over a new WebView.
  ReaderBridgeBundle createBundle() {
    // The renderer plays no media of its own, so the controller needs no
    // media-autoplay policy: the platform default (media needs a user
    // gesture) is the safer choice for untrusted EPUB content.
    final WebViewController controller = WebViewController();
    final ReaderWebViewDataSourceImpl dataSource = ReaderWebViewDataSourceImpl(
      controller,
      _snapshotDataSource,
      _scrollLockDataSource,
      _selectionMenuDataSource,
    );
    return ReaderBridgeBundle(
      webViewController: controller,
      coreRepository: ReaderCoreWebViewRepositoryImpl(
        controller,
        dataSource,
        _serverRepository,
      ),
      // The highlight and snapshot repositories wrap the same data source, so
      // they share the core repository's WebView channel.
      highlightRepository: ReaderHighlightWebViewRepositoryImpl(dataSource),
      snapshotRepository: ReaderSnapshotRepositoryImpl(dataSource),
    );
  }
}
