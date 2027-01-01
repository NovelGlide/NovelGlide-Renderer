import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_page_entity.dart';

/// What the pages hold for the device's screen reader, so an app can offer it
/// in place of the WebView, whose own text a screen reader can't follow from
/// page to page.
abstract class ScreenReaderRepository {
  /// Tells the page whether a screen reader is on. Off until told otherwise, and
  /// the page then does no work for one. Kept when the page is loaded again.
  void setScreenReaderOn({required bool isOn});

  /// Does what a tap on the piece named [key] does: follows a link, opens a
  /// picture.
  void press(String key);

  /// The page in view and the ones a turn either way lands on, in reading order,
  /// each time one of them changes. The page past a chapter's edge is missing
  /// until its chapter is laid out.
  Stream<List<ScreenReaderPageEntity>> get onPagesChanged;
}
