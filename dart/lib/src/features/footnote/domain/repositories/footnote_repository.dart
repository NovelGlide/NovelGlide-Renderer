import 'package:novel_glide_renderer/src/features/footnote/domain/entities/footnote_entity.dart';

/// Tells of a tapped footnote link and gets its content.
abstract class FootnoteRepository {
  /// The content of the footnote [href] names, which the renderer starts
  /// fetching when the link is tapped; this sends nothing. Listen before the
  /// reply can arrive: call it in the same synchronous section that receives
  /// the [onFootnoteClick] event.
  ///
  /// Throws [FootnoteLoadException] when the renderer cannot get the
  /// content or does not answer, or as soon as the reader closes.
  Future<FootnoteEntity> getFootnote(String href);

  /// The href of a footnote link the reader tapped; its content follows
  /// through [getFootnote].
  Stream<String> get onFootnoteClick;
}
