import 'package:novel_glide_renderer/src/core/android_web_view_settings/data/data_sources/android_web_view_settings_data_source_impl.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source_impl.dart';
import 'package:novel_glide_renderer/src/core/ios_web_view_settings/data/data_sources/ios_web_view_settings_data_source_impl.dart';
import 'package:novel_glide_renderer/src/core/web_server/data/data_sources/web_server_data_source_impl.dart';
import 'package:novel_glide_renderer/src/core/web_server/data/repositories/web_server_repository_impl.dart';
import 'package:novel_glide_renderer/src/core/web_view_snapshot/data/data_sources/web_view_snapshot_data_source_impl.dart';
import 'package:novel_glide_renderer/src/features/column_layout/data/repositories/column_layout_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/footnote/data/repositories/footnote_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/formula/data/repositories/formula_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/highlight/data/repositories/highlight_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/image_tap/data/repositories/image_tap_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/repositories/lookup_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/page_navigation/data/repositories/page_navigation_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/page_number/data/repositories/page_number_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/page_preload/data/repositories/page_preload_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/repositories/read_aloud_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_sources/reader_book_entry_data_source.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_sources/reader_reading_archive_data_source_impl.dart';
import 'package:novel_glide_renderer/src/features/reader/data/repositories/reader_core_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reader/data/repositories/reader_server_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/repositories/reader_server_repository.dart';
import 'package:novel_glide_renderer/src/features/reader/reader_bridge_bundle.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/repositories/reading_aid_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reading_position/data/repositories/reading_position_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/data/repositories/screen_reader_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/search/data/repositories/search_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/text_mark/data/repositories/text_mark_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/text_style/data/repositories/text_style_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/wide_content/data/repositories/wide_content_repository_impl.dart';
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
        ReaderReadingArchiveDataSourceImpl(),
      );

  final ReaderServerRepository _serverRepository;
  final WebViewSnapshotDataSourceImpl _snapshotDataSource =
      WebViewSnapshotDataSourceImpl();
  final IosWebViewSettingsDataSourceImpl _iosWebViewSettingsDataSource =
      IosWebViewSettingsDataSourceImpl();
  final AndroidWebViewSettingsDataSourceImpl _androidWebViewSettingsDataSource =
      AndroidWebViewSettingsDataSourceImpl();

  /// A new bridge for one book open, over a new WebView.
  ReaderBridgeBundle createBundle() {
    // The renderer plays no media of its own, so the controller needs no
    // media-autoplay policy: the platform default (media needs a user
    // gesture) is the safer choice for untrusted EPUB content.
    final WebViewController controller = WebViewController();
    final BridgeWebViewDataSourceImpl dataSource = BridgeWebViewDataSourceImpl(
      controller,
      _iosWebViewSettingsDataSource,
      _androidWebViewSettingsDataSource,
    );
    final ColumnLayoutRepositoryImpl columnLayoutRepository =
        ColumnLayoutRepositoryImpl(dataSource);
    final WideContentRepositoryImpl wideContentRepository =
        WideContentRepositoryImpl(dataSource);
    // Every repository wraps the same data source, so they share one WebView
    // channel.
    return ReaderBridgeBundle(
      webViewController: controller,
      coreRepository: ReaderCoreRepositoryImpl(
        controller,
        dataSource,
        _serverRepository,
        columnLayoutRepository,
        FormulaRepositoryImpl(dataSource),
        wideContentRepository,
      ),
      columnLayoutRepository: columnLayoutRepository,
      pageNavigationRepository: PageNavigationRepositoryImpl(dataSource),
      pageNumberRepository: PageNumberRepositoryImpl(dataSource),
      readingPositionRepository: ReadingPositionRepositoryImpl(dataSource),
      textStyleRepository: TextStyleRepositoryImpl(dataSource),
      textMarkRepository: TextMarkRepositoryImpl(dataSource),
      readingAidRepository: ReadingAidRepositoryImpl(dataSource),
      searchRepository: SearchRepositoryImpl(dataSource),
      lookupRepository: LookupRepositoryImpl(dataSource),
      highlightRepository: HighlightRepositoryImpl(dataSource),
      footnoteRepository: FootnoteRepositoryImpl(dataSource),
      imageTapRepository: ImageTapRepositoryImpl(dataSource),
      wideContentRepository: wideContentRepository,
      screenReaderRepository: ScreenReaderRepositoryImpl(dataSource),
      readAloudRepository: ReadAloudRepositoryImpl(dataSource),
      pagePreloadRepository: PagePreloadRepositoryImpl(
        dataSource,
        _snapshotDataSource,
      ),
    );
  }
}
