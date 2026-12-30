import 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_entity.dart';

/// Tells of a tapped table that the page had to shrink to its width, and names
/// the icon that opens it.
abstract class WideContentRepository {
  /// What a screen reader calls the icon at the corner of a shrunk [formula],
  /// and of a shrunk [table], in the app's language. Set before the book opens:
  /// an icon keeps the name it was drawn with.
  void setOpenLabels({required String formula, required String table});

  Stream<WideContentEntity> get onWideContentClick;
}
