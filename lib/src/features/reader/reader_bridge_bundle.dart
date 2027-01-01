import 'package:novel_glide_renderer/src/features/column_layout/domain/repositories/column_layout_repository.dart';
import 'package:novel_glide_renderer/src/features/footnote/domain/repositories/footnote_repository.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/repositories/highlight_repository.dart';
import 'package:novel_glide_renderer/src/features/image_tap/domain/repositories/image_tap_repository.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/repositories/lookup_repository.dart';
import 'package:novel_glide_renderer/src/features/page_navigation/domain/repositories/page_navigation_repository.dart';
import 'package:novel_glide_renderer/src/features/page_number/domain/repositories/page_number_repository.dart';
import 'package:novel_glide_renderer/src/features/page_preload/domain/repositories/page_preload_repository.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/repositories/read_aloud_repository.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/repositories/reader_core_repository.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/repositories/reading_aid_repository.dart';
import 'package:novel_glide_renderer/src/features/reading_position/domain/repositories/reading_position_repository.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/repositories/screen_reader_repository.dart';
import 'package:novel_glide_renderer/src/features/search/domain/repositories/search_repository.dart';
import 'package:novel_glide_renderer/src/features/text_mark/domain/repositories/text_mark_repository.dart';
import 'package:novel_glide_renderer/src/features/text_style/domain/repositories/text_style_repository.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/repositories/wide_content_repository.dart';
import 'package:webview_flutter/webview_flutter.dart';

/// Everything one open book needs to talk to its renderer: the WebView and the
/// repositories over the bridge into it, one for each feature.
///
/// Made by [ReaderBridgeFactory.createBundle], one per book open. The
/// repositories share one WebView channel, so they only work with
/// [webViewController]; the consumer puts that controller in a `WebViewWidget`.
/// Closing [coreRepository] closes the channel for all of them.
class ReaderBridgeBundle {
  const ReaderBridgeBundle({
    required this.webViewController,
    required this.coreRepository,
    required this.pageNavigationRepository,
    required this.pageNumberRepository,
    required this.readingPositionRepository,
    required this.columnLayoutRepository,
    required this.textStyleRepository,
    required this.textMarkRepository,
    required this.readingAidRepository,
    required this.searchRepository,
    required this.lookupRepository,
    required this.highlightRepository,
    required this.footnoteRepository,
    required this.imageTapRepository,
    required this.wideContentRepository,
    required this.readAloudRepository,
    required this.pagePreloadRepository,
    required this.screenReaderRepository,
  });

  /// The WebView the renderer runs in.
  final WebViewController webViewController;

  /// Opening the book, loading it again and closing it.
  final ReaderCoreRepository coreRepository;

  /// Turning pages and jumping to a place.
  final PageNavigationRepository pageNavigationRepository;

  /// The size of the numbers printed under the pages.
  final PageNumberRepository pageNumberRepository;

  /// Where in the book the reader is.
  final ReadingPositionRepository readingPositionRepository;

  /// How many columns a page shows.
  final ColumnLayoutRepository columnLayoutRepository;

  /// The text's size, colour and spacing.
  final TextStyleRepository textStyleRepository;

  /// What every mark over the text shares.
  final TextMarkRepository textMarkRepository;

  /// The readings over Chinese and Japanese text.
  final ReadingAidRepository readingAidRepository;

  /// Searching the whole book.
  final SearchRepository searchRepository;

  /// The word tapped to look up.
  final LookupRepository lookupRepository;

  /// The user's highlights, and the text selected to make one.
  final HighlightRepository highlightRepository;

  /// Footnotes.
  final FootnoteRepository footnoteRepository;

  /// Tapped pictures.
  final ImageTapRepository imageTapRepository;

  /// Tapped tables that the page had to shrink.
  final WideContentRepository wideContentRepository;

  /// The text a voice reads, and its mark on the page.
  final ReadAloudRepository readAloudRepository;

  /// Pictures of pages, for the page-turn animation.
  final PagePreloadRepository pagePreloadRepository;

  /// The pages as the device's screen reader reads them.
  final ScreenReaderRepository screenReaderRepository;
}
