import 'package:novel_glide_renderer/src/ios_web_view_settings/data/data_sources/ios_web_view_settings_data_source_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/reader_book_entry_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/reader_web_view_data_source_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_core_web_view_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_highlight_web_view_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_server_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_snapshot_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_server_repository.dart';
import 'package:novel_glide_renderer/src/reader/reader_bridge_bundle.dart';
import 'package:novel_glide_renderer/src/web_server/data/data_sources/web_server_data_source_impl.dart';
import 'package:novel_glide_renderer/src/web_server/data/repositories/web_server_repository_impl.dart';
import 'package:novel_glide_renderer/src/web_view_snapshot/data/data_sources/web_view_snapshot_data_source_impl.dart';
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
        WebServerRepositoryImpl(WebServerDataSourceImpl()),
        bookEntryDataSource,
      );

  final ReaderServerRepository _serverRepository;
  final WebViewSnapshotDataSourceImpl _snapshotDataSource =
      WebViewSnapshotDataSourceImpl();
  final IosWebViewSettingsDataSourceImpl _webViewSettingsDataSource =
      IosWebViewSettingsDataSourceImpl();

  /// A new bridge for one book open, over a new WebView.
  ReaderBridgeBundle createBundle() {
    // The renderer plays no media of its own, so the controller needs no
    // media-autoplay policy: the platform default (media needs a user
    // gesture) is the safer choice for untrusted EPUB content.
    final WebViewController controller = WebViewController();
    final ReaderWebViewDataSourceImpl dataSource = ReaderWebViewDataSourceImpl(
      controller,
      _snapshotDataSource,
      _webViewSettingsDataSource,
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
