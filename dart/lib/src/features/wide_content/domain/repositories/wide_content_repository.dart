import 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_entity.dart';

/// Tells of a tapped table that the page had to shrink to its width.
abstract class WideContentRepository {
  Stream<WideContentEntity> get onWideContentClick;
}
